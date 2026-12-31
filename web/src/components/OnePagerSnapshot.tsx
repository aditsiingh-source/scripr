"use client";

import { useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  Loader2,
} from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import {
  INDIA_HQ_CITIES,
  INDIA_MAP_VIEWBOX,
  INDIA_STATES,
} from "@/data/indiaStates";
import type { StockFootprint } from "@/data/stockFootprints";
import { fmtCroreCompact, fmtYearLabel } from "@/lib/format";
import { computeRevenueSplit } from "@/lib/revenueSplit";
import {
  extractCompanyOverview,
  getPriceTagVerdict,
  getStockHook,
  shortCompanyName,
} from "@/lib/story";
import type { StockDetail, ValuationBand } from "@/lib/types";

const STEP_LABELS = [
  "Cover",
  "Overview",
  "Map",
  "Revenue",
  "Phase",
  "Safety",
  "Returns",
  "Valuation",
  "CTA",
] as const;

const HEADER_STEPS = [
  { key: "Overview", short: "Info", full: "Overview" },
  { key: "Map", short: "Map", full: "Map" },
  { key: "Revenue", short: "Rev", full: "Revenue" },
  { key: "Phase", short: "Phase", full: "Phase" },
  { key: "Safety", short: "Debt", full: "Safety" },
  { key: "Returns", short: "Ret", full: "Returns" },
  { key: "Valuation", short: "Val", full: "Value" },
] as const;

type HeaderKey = (typeof HEADER_STEPS)[number]["key"];

const PHASE_META: {
  num: number;
  name: string;
  short: string;
  summary: string;
}[] = [
  {
    num: 1,
    name: "Startup",
    short: "Startup",
    summary: "Proving the product and building early market share.",
  },
  {
    num: 2,
    name: "Hyper Growth",
    short: "Growth",
    summary: "Sales expanding fast as demand scales up.",
  },
  {
    num: 3,
    name: "Operating Leverage",
    short: "Leverage",
    summary: "Profits growing faster than revenue as scale kicks in.",
  },
  {
    num: 4,
    name: "Capital Return",
    short: "Return",
    summary: "Growing, profitable, and returning cash to shareholders.",
  },
  {
    num: 5,
    name: "Decline",
    short: "Decline",
    summary: "Sales or margins cooling — needs a fresh catalyst.",
  },
];

function fmtWholeRupee(price: number | null): string {
  if (price === null || !Number.isFinite(price)) return "—";
  return `₹${Math.floor(price).toLocaleString("en-IN")}`;
}

function fmtCompactMcap(cr: number | null): string {
  if (cr === null || !Number.isFinite(cr)) return "—";
  if (cr >= 100000) return `₹${(cr / 100000).toFixed(1)}L Cr`;
  if (cr >= 1000) return `₹${(cr / 1000).toFixed(1)}K Cr`;
  return `₹${Math.round(cr)} Cr`;
}

function fmtShortPct(pct: number): string {
  const sign = pct > 0 ? "+" : "";
  return `${sign}${Math.round(pct)}%`;
}

function fmtMultAxis(val: number): string {
  return `${val < 10 ? val.toFixed(1) : val.toFixed(0)}×`;
}

function estimateBandPercentile(val: number, b: ValuationBand): number {
  const pts: [number, number][] = [
    [b.q10, 10],
    [b.q30, 30],
    [b.q50, 50],
    [b.q70, 70],
    [b.q90, 90],
  ];
  if (val <= b.q10) {
    const slope = (b.q30 - b.q10) / 20 || 1;
    return Math.max(2, Math.round(10 - (b.q10 - val) / slope));
  }
  if (val >= b.q90) {
    const slope = (b.q90 - b.q70) / 20 || 1;
    return Math.min(98, Math.round(90 + (val - b.q90) / slope));
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, p0] = pts[i];
    const [x1, p1] = pts[i + 1];
    if (val >= x0 && val <= x1) {
      const span = x1 - x0;
      if (span <= 0) return p0;
      return Math.round(p0 + ((val - x0) / span) * (p1 - p0));
    }
  }
  return 50;
}

function buildLinearPath(pts: number[], w: number, h: number, padY = 10): string {
  if (pts.length < 2) return "";
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  return pts
    .map((v, i) => {
      const x = (i / (pts.length - 1)) * w;
      const y = h - padY - ((v - min) / span) * (h - padY * 2);
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function buildLinearArea(pts: number[], w: number, h: number, padY = 10): string {
  const line = buildLinearPath(pts, w, h, padY);
  if (!line) return "";
  return `${line} L ${w} ${h} L 0 ${h} Z`;
}

function getLinearLastPoint(
  pts: number[],
  w: number,
  h: number,
  padY = 10
): { x: number; y: number } | null {
  if (pts.length < 2) return null;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const last = pts[pts.length - 1];
  return {
    x: w,
    y: h - padY - ((last - min) / span) * (h - padY * 2),
  };
}

function fmtQuarterShort(period: string): string {
  const d = new Date(`${period}T00:00:00`);
  if (Number.isNaN(d.getTime())) return period.slice(2, 7);
  const m = d.toLocaleDateString("en-IN", { month: "short" });
  const yr = String(d.getFullYear()).slice(2);
  return `${m} '${yr}`;
}

export function OnePagerSnapshot({
  stock,
  footprint = null,
}: {
  stock: StockDetail;
  footprint?: StockFootprint | null;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const uid = useId().replace(/:/g, "");

  const info = useMemo(() => {
    const sym = stock.meta.symbol;
    const shortName = shortCompanyName(stock.meta.company_name);
    const priceTag = getPriceTagVerdict(stock);
    const revenueSplit = computeRevenueSplit(stock.financials.annual_income_cr);
    const overview = extractCompanyOverview(stock.meta.business_summary);

    // ── Balance sheet (Debt vs Equity) ──
    const latestBal =
      stock.financials.annual_balance_cr &&
      stock.financials.annual_balance_cr.length > 0
        ? stock.financials.annual_balance_cr[
            stock.financials.annual_balance_cr.length - 1
          ]
        : null;
    const rawDebt = latestBal?.total_debt ?? stock.health.total_debt_cr ?? null;
    const rawEquity = latestBal?.total_equity ?? null;
    const debt = Math.max(0, rawDebt ?? 0);
    const equity = Math.max(0, rawEquity ?? 0);
    const deTotal = debt + equity;
    const equityPct = deTotal > 0 ? (equity / deTotal) * 100 : null;
    const debtPct = deTotal > 0 ? (debt / deTotal) * 100 : null;
    const deRatio =
      equity > 0
        ? debt / equity
        : stock.health.debt_to_equity !== null
          ? stock.health.debt_to_equity / 100
          : null;

    // ── 5Y price series for Cover & Valuation slides ──
    const bandSeriesRaw = (stock.valuation_bands?.series ?? []).filter(
      (b): b is { date: string; close: number } =>
        b.close !== null && Number.isFinite(b.close) && b.close > 0
    );
    const weeklyBars = (stock.price_history_weekly ?? []).filter(
      (b): b is typeof b & { close: number } =>
        b.close !== null && Number.isFinite(b.close) && b.close > 0
    );
    const coverSource =
      bandSeriesRaw.length >= 24
        ? bandSeriesRaw
        : weeklyBars.slice(-260).map((b) => ({ date: b.date, close: b.close }));

    const coverSeries = [...coverSource];
    if (
      coverSeries.length > 0 &&
      stock.market.current_price !== null &&
      stock.market.current_price > 0
    ) {
      coverSeries[coverSeries.length - 1] = {
        ...coverSeries[coverSeries.length - 1],
        close: stock.market.current_price,
      };
    }

    const coverPts = coverSeries.map((b) => b.close);
    const coverFirst = coverPts[0] ?? null;
    const coverLast = coverPts[coverPts.length - 1] ?? null;
    const coverReturnPct =
      coverFirst && coverLast ? ((coverLast - coverFirst) / coverFirst) * 100 : null;

    const coverYearLabels: { label: string; pctX: number }[] = [];
    if (coverSeries.length >= 4) {
      const seen = new Set<string>();
      coverSeries.forEach((pt, i) => {
        const yr = pt.date.slice(0, 4);
        const yrNum = Number(yr);
        if (
          !seen.has(yr) &&
          Number.isFinite(yrNum) &&
          yrNum <= 2026 &&
          i > coverSeries.length * 0.06 &&
          i < coverSeries.length * 0.94
        ) {
          seen.add(yr);
          coverYearLabels.push({
            label: yr,
            pctX: (i / (coverSeries.length - 1)) * 100,
          });
        }
      });
    }
    const yearsSpan =
      coverSeries.length >= 2
        ? Math.max(
            1,
            Math.min(
              5,
              Math.round(
                (new Date(coverSeries[coverSeries.length - 1].date).getTime() -
                  new Date(coverSeries[0].date).getTime()) /
                  (365.25 * 24 * 3600 * 1000)
              )
            )
          )
        : 5;

    // ── Annual income & phase proof ──
    const incRows = (stock.financials.annual_income_cr ?? []).filter(
      (r) => r.revenue !== null && r.revenue > 0
    );
    const revPts = incRows.map((r) => r.revenue as number);
    const profitPts = incRows
      .map((r) => r.net_income)
      .filter((v): v is number => v !== null);
    const latestRev = revPts[revPts.length - 1] ?? null;
    const latestProfit = profitPts[profitPts.length - 1] ?? null;
    const firstYear = incRows[0] ? fmtYearLabel(incRows[0].period) : null;
    const lastYear = incRows[incRows.length - 1]
      ? fmtYearLabel(incRows[incRows.length - 1].period)
      : null;

    const revGrowth = stock.health.revenue_growth_yoy_pct;
    const splitProfitSeg = revenueSplit?.isProfit
      ? revenueSplit.segments.find((s) => s.key === "profit")
      : null;
    const margin =
      splitProfitSeg !== undefined && splitProfitSeg !== null
        ? splitProfitSeg.pct
        : latestRev !== null && latestRev > 0 && latestProfit !== null
          ? (latestProfit / latestRev) * 100
          : stock.health.profit_margin_pct;
    const roe = stock.health.roe_pct;
    const pe = stock.market.trailing_pe;
    const pb = stock.market.price_to_book;
    const peBand = stock.valuation_bands?.pe ?? null;
    const activeBand = priceTag.band;

    const lifecycle = stock.stage_analysis.lifecycle;
    const phaseNum = Math.max(1, Math.min(5, lifecycle.phase_number ?? 3));
    const phaseInfo = PHASE_META.find((p) => p.num === phaseNum) ?? PHASE_META[2];

    // ── 10-year calendar returns (live synced to current_price) ──
    const annualReturns = (stock.annual_returns?.years ?? []).slice(-10).map((row) => {
      if (
        row.ytd &&
        stock.market.current_price !== null &&
        stock.market.current_price > 0 &&
        stock.annual_returns?.prev_year_close &&
        stock.annual_returns.prev_year_close > 0
      ) {
        const live =
          ((stock.market.current_price / stock.annual_returns.prev_year_close) - 1) * 100;
        return { ...row, pct: Math.round(live * 100) / 100 };
      }
      return row;
    });
    const avgAnnualReturn =
      annualReturns.length > 0
        ? annualReturns.reduce((s, r) => s + r.pct, 0) / annualReturns.length
        : null;

    // ── Quarterly momentum (last 4 quarters) ──
    const allQ = (stock.financials.quarterly_income_cr ?? []).filter(
      (q) => q.revenue !== null && q.revenue > 0
    );
    const quarters = allQ.slice(-4).map((q) => ({
      label: fmtQuarterShort(q.period),
      revenue: q.revenue ?? 0,
      profit: q.net_income ?? 0,
    }));
    let qRevDeltaPct: number | null = null;
    let qProfDeltaPct: number | null = null;
    let qDeltaTag = "QoQ";
    if (allQ.length >= 5) {
      const curr = allQ[allQ.length - 1];
      const yoy = allQ[allQ.length - 5];
      if (curr.revenue && yoy.revenue && yoy.revenue > 0) {
        qRevDeltaPct = ((curr.revenue - yoy.revenue) / yoy.revenue) * 100;
        qDeltaTag = "YoY";
      }
      if (
        curr.net_income !== null &&
        yoy.net_income !== null &&
        yoy.net_income > 0
      ) {
        qProfDeltaPct = ((curr.net_income - yoy.net_income) / yoy.net_income) * 100;
      }
    } else if (quarters.length >= 2) {
      const curr = quarters[quarters.length - 1];
      const prev = quarters[quarters.length - 2];
      if (prev.revenue > 0) {
        qRevDeltaPct = ((curr.revenue - prev.revenue) / prev.revenue) * 100;
      }
      if (prev.profit > 0) {
        qProfDeltaPct = ((curr.profit - prev.profit) / prev.profit) * 100;
      }
    }

    // Cap revenue split table cleanly to max 5 rows (top 4 costs + Profit) so it never overflows
    const displayRevSegments = (() => {
      if (!revenueSplit) return [];
      const segs = revenueSplit.segments;
      if (segs.length <= 5) return segs;
      const profitRow = segs.find((s) => s.key === "profit");
      const costs = segs.filter((s) => s.key !== "profit");
      const top3 = costs.slice(0, 3);
      const rest = costs.slice(3);
      const otherAmt = rest.reduce((a, s) => a + s.amountCr, 0);
      const otherPct = rest.reduce((a, s) => a + s.pct, 0);
      const otherFlex = rest.reduce((a, s) => a + s.flexGrow, 0);
      const out = [
        ...top3,
        {
          key: "other_merged",
          label: "Tax & Other Costs",
          amountCr: otherAmt,
          pct: Math.round(otherPct * 10) / 10,
          flexGrow: Math.max(1, otherFlex),
          color: "#eab308",
          textClass: "text-[#121214]",
          note: "Remaining operating & tax items",
        },
      ];
      if (profitRow) out.push(profitRow);
      return out;
    })();

    const valPct =
      priceTag.percentile !== null
        ? Math.max(4, Math.min(96, priceTag.percentile))
        : 50;

    return {
      symbol: sym,
      shortName,
      industry: stock.meta.nse_industry,
      currentPrice: stock.market.current_price,
      priceText: fmtWholeRupee(stock.market.current_price),
      mcapText: fmtCompactMcap(stock.market.market_cap_cr),
      high52: fmtWholeRupee(stock.market.fifty_two_week_high),
      low52: fmtWholeRupee(stock.market.fifty_two_week_low),
      hook: getStockHook(stock),
      overview,
      priceTag,
      activeBand,
      peBand,
      valPct,
      periodLabel: revenueSplit?.periodLabel ?? lastYear ?? "FY26",
      isFinancial: stock.meta.is_financial,
      pe,
      pb,
      roe,
      margin,
      revGrowth,
      revenueSplit,
      displayRevSegments,
      equity,
      debt,
      equityPct,
      debtPct,
      deRatio,
      coverPts,
      coverReturnPct,
      coverPositive: coverReturnPct === null ? true : coverReturnPct >= 0,
      coverYearLabels: coverYearLabels.slice(-4),
      yearsSpan,
      revPts,
      profitPts,
      firstYear,
      lastYear,
      latestRev,
      latestProfit,
      phaseNum,
      phaseInfo,
      hasDividends: Boolean(stock.dividends?.has_dividends),
      divYield: stock.market.dividend_yield_pct,
      divStreak: stock.dividends?.streak_years ?? 0,
      annualReturns,
      avgAnnualReturn,
      quarters,
      qRevDeltaPct,
      qProfDeltaPct,
      qDeltaTag,
    };
  }, [stock]);

  const scrollToSlide = (idx: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(STEP_LABELS.length - 1, idx));
    const child = el.children[clamped] as HTMLElement | undefined;
    if (child) {
      child.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
    setActiveIdx(clamped);
  };

  const onScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const slideW = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 1;
    const next = Math.round(el.scrollLeft / (slideW + 16));
    setActiveIdx(Math.max(0, Math.min(STEP_LABELS.length - 1, next)));
  };

  const handleDownload = async () => {
    const container = scrollerRef.current;
    if (!container) return;

    try {
      setDownloading(true);
      const html2canvas = (await import("html2canvas-pro")).default;

      // Wait for web fonts & all slide logos to be fully decoded so capture is 100% 1:1
      if (typeof document !== "undefined" && document.fonts?.ready) {
        await document.fonts.ready;
      }
      const imgs = Array.from(container.querySelectorAll("img"));
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? img.decode().catch(() => {})
            : new Promise<void>((resolve) => {
                img.addEventListener("load", () => resolve(), { once: true });
                img.addEventListener("error", () => resolve(), { once: true });
              })
        )
      );

      const cards = Array.from(container.children).filter(
        (node): node is HTMLElement => node instanceof HTMLElement
      );
      const slugs = [
        "cover",
        "overview",
        "map",
        "revenue",
        "phase",
        "safety",
        "returns",
        "valuation",
        "cta",
      ];

      const blobs: { filename: string; blob: Blob }[] = [];
      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        const computedBg = window.getComputedStyle(card).backgroundColor || "#f7f7f5";

        // Snapshot exact computed SVG colors & pixel dimensions from the live DOM
        const origSvgs = Array.from(card.querySelectorAll("svg"));
        const svgSnapshots = origSvgs.map((svg) => {
          const r = svg.getBoundingClientRect();
          const nodes = Array.from(svg.querySelectorAll("*")).map((el) => {
            const cs = window.getComputedStyle(el);
            return {
              fill: cs.fill,
              stroke: cs.stroke,
              stopColor: cs.stopColor,
              color: cs.color,
            };
          });
          return { w: r.width, h: r.height, nodes };
        });

        const canvas = await html2canvas(card, {
          scale: 3,
          useCORS: true,
          allowTaint: false,
          logging: false,
          backgroundColor: computedBg,
          windowWidth: 1024,
          windowHeight: 1024,
          width: 420,
          height: 420,
          scrollX: 0,
          scrollY: 0,
          onclone: (_doc, clonedCard) => {
            clonedCard.style.width = "420px";
            clonedCard.style.maxWidth = "420px";
            clonedCard.style.height = "420px";
            clonedCard.style.aspectRatio = "1 / 1";
            clonedCard.style.boxShadow = "none";
            clonedCard.style.margin = "0";
            clonedCard.style.transform = "none";
            // Resolve CSS variables & color-mix() inside every cloned SVG so Canvas paints exact colors
            const clonedSvgs = Array.from(clonedCard.querySelectorAll("svg"));
            clonedSvgs.forEach((cSvg, sIdx) => {
              const snap = svgSnapshots[sIdx];
              if (!snap) return;
              const cr = cSvg.getBoundingClientRect();
              const targetW = cr.width > 0 ? cr.width : snap.w;
              const targetH = cr.height > 0 ? cr.height : snap.h;
              if (targetW > 0 && targetH > 0) {
                cSvg.setAttribute("width", String(targetW));
                cSvg.setAttribute("height", String(targetH));
              }
              const cNodes = Array.from(cSvg.querySelectorAll("*"));
              cNodes.forEach((cEl, nIdx) => {
                const st = snap.nodes[nIdx];
                if (!st) return;
                const tag = cEl.tagName.toLowerCase();
                if (tag === "stop") {
                  if (st.stopColor) cEl.setAttribute("stop-color", st.stopColor);
                  return;
                }
                if (cEl.getAttribute("fill") && !cEl.getAttribute("fill")?.startsWith("url(") && st.fill) {
                  cEl.setAttribute("fill", st.fill);
                }
                if (cEl.getAttribute("stroke") && st.stroke) {
                  cEl.setAttribute("stroke", st.stroke);
                }
              });
            });
          },
        });

        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), "image/png", 1)
        );
        if (blob) {
          const slug = slugs[i] ?? `slide-${i + 1}`;
          blobs.push({
            filename: `${info.symbol.toLowerCase()}-0${i + 1}-${slug}.png`,
            blob,
          });
        }
      }

      for (let i = 0; i < blobs.length; i++) {
        const s = blobs[i];
        const url = URL.createObjectURL(s.blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = s.filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        if (i < blobs.length - 1) {
          await new Promise((r) => setTimeout(r, 220));
        }
      }

      if (blobs.length > 0) {
        setDownloaded(true);
        setTimeout(() => setDownloaded(false), 2600);
      }
    } finally {
      setDownloading(false);
    }
  };

  // Architectural graph-paper texture
  const gridBgStyle = {
    backgroundImage:
      "linear-gradient(to right, color-mix(in srgb, var(--text-primary) 4.2%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--text-primary) 4.2%, transparent) 1px, transparent 1px)",
    backgroundSize: "24px 24px",
  };

  // Slightly taller on 375px phones (330x374) so zero content ever clips; crisp 420x420 square on PC
  const cardShell =
    "hero-theme-invert snap-center snap-always shrink-0 w-[88vw] max-w-[392px] sm:w-[420px] aspect-[4/4.55] sm:aspect-square flex flex-col justify-between overflow-hidden rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5 sm:p-5 text-[var(--text-primary)] shadow-[0_12px_32px_-12px_rgba(0,0,0,0.16)] dark:shadow-[0_20px_48px_-14px_rgba(0,0,0,0.6)]";

  const subCard =
    "rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]";

  // Zero-clipping pill stepper across top (Slides 2..8)
  const StepperHeader = ({ activeLabel }: { activeLabel: HeaderKey }) => (
    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
      <CompanyLogo
        symbol={info.symbol}
        companyName={stock.meta.company_name}
        website={stock.meta.website}
        size="sm"
        priority
        className="!h-5 !w-5 shrink-0"
      />
      <div className="flex min-w-0 flex-1 items-center justify-between gap-0.5">
        {HEADER_STEPS.map((st) => {
          const active = st.key === activeLabel;
          return (
            <span
              key={st.key}
              className={`rounded-full px-1.5 py-[2px] text-[7.5px] sm:text-[8.5px] leading-none whitespace-nowrap ${
                active
                  ? "bg-[var(--signal-bull)] text-[#09090b] font-bold"
                  : "text-[var(--text-muted)] font-medium"
              }`}
            >
              <span className="sm:hidden">{st.short}</span>
              <span className="hidden sm:inline">{st.full}</span>
            </span>
          );
        })}
      </div>
    </div>
  );

  const CardFooter = () => (
    <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-1.5 sm:pt-2 text-[8.5px] sm:text-[9.5px]">
      <span className="shrink-0 whitespace-nowrap font-display text-[11.5px] sm:text-[13px] font-semibold tracking-[-0.055em] leading-none text-[var(--text-primary)] select-none">
        scripr.in
      </span>
      <span className="shrink-0 whitespace-nowrap font-mono text-[var(--text-muted)] tabular-nums leading-none">
        {info.symbol} · {info.periodLabel}
      </span>
    </div>
  );

  const coverStroke = info.coverPositive ? "var(--signal-bull)" : "var(--signal-bear)";
  const coverLine = buildLinearPath(info.coverPts, 286, 98, 10);
  const coverArea = buildLinearArea(info.coverPts, 286, 98, 10);
  const coverEnd = getLinearLastPoint(info.coverPts, 286, 98, 10);

  const revLine = buildLinearPath(info.revPts, 130, 30, 4);
  const revArea = buildLinearArea(info.revPts, 130, 30, 4);
  const revEnd = getLinearLastPoint(info.revPts, 130, 30, 4);

  const profitLine = buildLinearPath(info.profitPts, 130, 30, 4);
  const profitArea = buildLinearArea(info.profitPts, 130, 30, 4);
  const profitEnd = getLinearLastPoint(info.profitPts, 130, 30, 4);

  const isGrowing = (info.revGrowth ?? 0) >= 0;
  const isProfitable = (info.latestProfit ?? 0) > 0;

  return (
    <section className="mt-12 sm:mt-16 border-t-[6px] border-[var(--border-subtle)] pt-8 sm:pt-10 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-[30px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Snapshot Slides
          </h2>
        </div>

        <div className="hidden sm:flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollToSlide(activeIdx - 1)}
            disabled={activeIdx === 0}
            aria-label="Previous slide"
            className="pressable rounded-[6px] border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollToSlide(activeIdx + 1)}
            disabled={activeIdx === STEP_LABELS.length - 1}
            aria-label="Next slide"
            className="pressable rounded-[6px] border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Horizontal 9-slide carousel */}
      <div
        ref={scrollerRef}
        onScroll={onScroll}
        className="-mx-3 sm:-mx-6 -my-3 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain scroll-px-4 px-4 sm:px-6 py-6 scrollbar-none"
      >
        {/* ════════════════════════════════════════════════════════════════
            SLIDE 1: CALM COVER — CHEAP OR EXPENSIVE?
           ════════════════════════════════════════════════════════════════ */}
        <article className={cardShell} style={gridBgStyle}>
          <div className="flex shrink-0 flex-col items-center pt-4 sm:pt-6 text-center">
            <CompanyLogo
              symbol={info.symbol}
              companyName={stock.meta.company_name}
              website={stock.meta.website}
              size="lg"
              priority
              className="!h-14 !w-14 sm:!h-16 sm:!w-16 shadow-sm"
            />
            <h3 className="mt-3.5 sm:mt-4 max-w-[316px] text-balance font-display text-[20px] sm:text-[24px] font-bold leading-[1.15] tracking-[-0.03em] text-[var(--text-primary)]">
              Is {info.shortName} cheap or expensive at {info.priceText}?
            </h3>
            <ArrowRight
              className="mt-2 h-4 w-4 text-[var(--text-muted)]"
              strokeWidth={2.2}
            />
          </div>

          <div className="mt-2 flex flex-1 min-h-0 items-center px-0.5">
            {coverLine && (() => {
              const cMin = Math.min(...info.coverPts);
              const cMax = Math.max(...info.coverPts);
              const cMid = (cMin + cMax) / 2;
              const endY = coverEnd?.y ?? 48;
              const badgeAbove = endY > 52;
              const badgeY = badgeAbove ? Math.max(10, endY - 36) : Math.min(72, endY + 22);
              const badgeX = 212;
              const dotX = 334;
              const ctrlX = (badgeX + 64 + dotX) / 2 + 6;
              const ctrlY = badgeAbove ? badgeY + 12 : badgeY + 2;

              return (
                <svg
                  viewBox="0 0 348 122"
                  className="w-full h-[126px] sm:h-[148px] overflow-visible"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id={`cov-${uid}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={coverStroke} stopOpacity="0.22" />
                      <stop offset="100%" stopColor={coverStroke} stopOpacity="0.01" />
                    </linearGradient>
                  </defs>

                  {[
                    { y: 10, val: cMax },
                    { y: 49, val: cMid },
                    { y: 88, val: cMin },
                  ].map((t) => (
                    <g key={t.y}>
                      <line
                        x1="48"
                        y1={t.y}
                        x2="334"
                        y2={t.y}
                        stroke="var(--border-subtle)"
                        strokeWidth="1"
                      />
                      <text
                        x="42"
                        y={t.y + 3}
                        textAnchor="end"
                        fill="var(--text-muted)"
                        fontSize="8.5"
                        fontFamily="ui-monospace, monospace"
                      >
                        {fmtWholeRupee(t.val)}
                      </text>
                    </g>
                  ))}

                  <g transform="translate(48, 0)">
                    <path d={coverArea} fill={`url(#cov-${uid})`} />
                    <path
                      d={coverLine}
                      fill="none"
                      stroke={coverStroke}
                      strokeWidth="2.1"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>

                  {coverEnd && (
                    <>
                      <path
                        d={`M ${badgeX + 62} ${badgeY + 10} Q ${ctrlX} ${ctrlY} ${dotX - 6} ${endY + (badgeAbove ? -3 : 3)}`}
                        fill="none"
                        stroke="var(--text-secondary)"
                        strokeWidth="1.2"
                        strokeDasharray="3 2.5"
                        strokeLinecap="round"
                      />
                      <rect
                        x={badgeX}
                        y={badgeY}
                        width="60"
                        height="20"
                        rx="5"
                        fill={coverStroke}
                      />
                      <text
                        x={badgeX + 30}
                        y={badgeY + 13.5}
                        textAnchor="middle"
                        fill="#09090b"
                        fontSize="9.5"
                        fontWeight="700"
                        fontFamily="ui-monospace, monospace"
                      >
                        {info.priceText}
                      </text>
                      <circle
                        cx={dotX}
                        cy={endY}
                        r="6"
                        fill={coverStroke}
                        fillOpacity="0.24"
                      />
                      <circle
                        cx={dotX}
                        cy={endY}
                        r="3"
                        fill="var(--bg-canvas)"
                        stroke={coverStroke}
                        strokeWidth="2.1"
                      />
                    </>
                  )}

                  {info.coverYearLabels.map((yl) => (
                    <text
                      key={yl.label}
                      x={48 + (yl.pctX / 100) * 286}
                      y="112"
                      textAnchor="middle"
                      fill="var(--text-muted)"
                      fontSize="8.5"
                      fontFamily="ui-monospace, monospace"
                    >
                      {yl.label}
                    </text>
                  ))}
                </svg>
              );
            })()}
          </div>

          <div className="flex shrink-0 flex-col items-center gap-1.5 pb-1 text-center">
            <p className="whitespace-nowrap font-display text-[12.5px] sm:text-[14px] text-[var(--text-secondary)] tabular-nums leading-[1.25]">
              <span
                className={`font-bold ${
                  info.coverPositive
                    ? "text-[var(--signal-bull)]"
                    : "text-[var(--signal-bear)]"
                }`}
              >
                {info.coverReturnPct !== null ? fmtShortPct(info.coverReturnPct) : "—"}
              </span>{" "}
              over {info.yearsSpan} {info.yearsSpan === 1 ? "year" : "years"}
            </p>
            <span className="block whitespace-nowrap font-display text-[10px] font-medium tracking-[-0.04em] text-[var(--text-muted)]/75 leading-none">
              scripr.in
            </span>
          </div>
        </article>

        {/* ════════════════════════════════════════════════════════════════
            SLIDE 2: OVERVIEW (CALM, COHESIVE, ZERO DEAD GAPS)
           ════════════════════════════════════════════════════════════════ */}
        <article className={cardShell} style={gridBgStyle}>
          <StepperHeader activeLabel="Overview" />

          <div className="my-2 flex min-h-0 flex-1 flex-col justify-center gap-2.5 sm:gap-3">
            <h3 className="shrink-0 font-display text-[22px] sm:text-[26px] font-bold tracking-[-0.03em] text-[var(--text-primary)] leading-none">
              Overview
            </h3>

            {/* Card 1: Crisp plain-English hook */}
            <div className={`${subCard} p-3 sm:p-4 flex items-start gap-2.5 sm:gap-3`}>
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--signal-bull)]/14 text-[var(--signal-bull)]">
                <Compass className="h-3.5 w-3.5" strokeWidth={2} />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-[8px] sm:text-[8.5px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                  What does {info.shortName} do?
                </p>
                <p className="mt-1 text-[11px] sm:text-[12.5px] leading-[1.45] text-[var(--text-primary)] line-clamp-3">
                  {info.hook}
                </p>
              </div>
            </div>

            {/* Card 2: Sector & scale */}
            <div className={`${subCard} p-3 sm:p-4 flex items-start gap-2.5 sm:gap-3`}>
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--signal-bull)]/14 text-[var(--signal-bull)]">
                <Building2 className="h-3.5 w-3.5" strokeWidth={2} />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-[8px] sm:text-[8.5px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                  Position in India
                </p>
                <p className="mt-1 text-[11px] sm:text-[12.5px] leading-[1.42] text-[var(--text-secondary)]">
                  {info.industry}
                  {info.overview.foundedYear ? ` · Est. ${info.overview.foundedYear}` : ""}
                  {footprint?.hqCity ? ` · HQ ${footprint.hqCity}` : ""}.
                </p>
              </div>
            </div>

            {/* Calm 4-number vital strip */}
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
              {[
                { label: "Mkt Cap", value: info.mcapText, tone: "neutral" },
                {
                  label: "P/E",
                  value: info.pe !== null ? `${info.pe.toFixed(1)}×` : "—",
                  tone: "neutral",
                },
                {
                  label: "ROE",
                  value: info.roe !== null ? `${info.roe.toFixed(1)}%` : "—",
                  tone: info.roe !== null && info.roe >= 15 ? "bull" : "neutral",
                },
                {
                  label: "Margin",
                  value: info.margin !== null ? `${info.margin.toFixed(1)}%` : "—",
                  tone:
                    info.margin !== null
                      ? info.margin >= 10
                        ? "bull"
                        : info.margin < 0
                          ? "bear"
                          : "neutral"
                      : "neutral",
                },
              ].map((k) => (
                <div key={k.label} className={`${subCard} px-1.5 py-2.5 sm:py-3 text-center`}>
                  <p className="font-mono text-[7.5px] sm:text-[8px] uppercase tracking-[0.05em] text-[var(--text-muted)]">
                    {k.label}
                  </p>
                  <p
                    className={`mt-1.5 font-mono text-[10.5px] sm:text-[12.5px] font-bold tabular-nums leading-none whitespace-nowrap ${
                      k.tone === "bull"
                        ? "text-[var(--signal-bull)]"
                        : k.tone === "bear"
                          ? "text-[var(--signal-bear)]"
                          : "text-[var(--text-primary)]"
                    }`}
                  >
                    {k.value}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <CardFooter />
        </article>

        {/* ════════════════════════════════════════════════════════════════
            SLIDE 3: INDIA MAP — WHERE IT OPERATES? (ALWAYS CRISP & VISIBLE)
           ════════════════════════════════════════════════════════════════ */}
        <article className={cardShell} style={gridBgStyle}>
          <StepperHeader activeLabel="Map" />

          <div className="my-1 flex min-h-0 flex-1 flex-col justify-between gap-1 overflow-hidden">
            <div className="shrink-0">
              <h3 className="truncate font-display text-[17px] sm:text-[20px] font-bold tracking-[-0.03em] text-[var(--text-primary)] leading-tight">
                Where {info.shortName} operates
              </h3>
              {footprint?.note && (
                <p className="mt-0.5 text-[9.5px] sm:text-[10px] leading-[1.3] text-[var(--text-secondary)] line-clamp-2">
                  {footprint.note}
                </p>
              )}
            </div>

            {footprint ? (() => {
              const primarySet = new Set(footprint.primary);
              const secondarySet = new Set(footprint.secondary);
              const hqCoords = INDIA_HQ_CITIES[footprint.hqCity] ?? [130, 220];
              return (
                <>
                  <div className="flex w-full flex-1 min-h-0 items-center justify-center">
                    <svg
                      viewBox={`-3 -3 ${INDIA_MAP_VIEWBOX.width + 6} ${INDIA_MAP_VIEWBOX.height + 6}`}
                      className="block w-[176px] sm:w-[194px] h-auto shrink-0"
                      role="img"
                      aria-label={`India map for ${info.shortName}`}
                    >
                      {/* Crisp 1px light-grey outer international border silhouette (snapshots only; inner half covered by filled states) */}
                      <g
                        fill="none"
                        stroke="color-mix(in srgb, var(--text-primary) 36%, var(--bg-canvas))"
                        strokeWidth="3.6"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      >
                        {INDIA_STATES.filter((st) => st.code !== "LD").map((st) => (
                          <path key={`o-${st.code}-${st.name}`} d={st.d} />
                        ))}
                      </g>
                      {INDIA_STATES.map((st) => {
                        const isMain =
                          st.code === footprint.hqState || primarySet.has(st.code);
                        const isSec = !isMain && secondarySet.has(st.code);
                        return (
                          <path
                            key={`${st.code}-${st.name}`}
                            d={st.d}
                            fill={
                              isMain
                                ? "var(--signal-bull)"
                                : isSec
                                  ? "color-mix(in srgb, var(--signal-bull) 44%, var(--bg-canvas))"
                                  : "color-mix(in srgb, var(--text-primary) 13%, var(--bg-canvas))"
                            }
                            stroke="var(--bg-canvas)"
                            strokeWidth={isMain ? 1.15 : 0.85}
                            strokeLinejoin="round"
                          />
                        );
                      })}
                      <g transform={`translate(${hqCoords[0]}, ${hqCoords[1]})`}>
                        <path
                          d="M 0 0 C -2 -4.5 -8.5 -10.5 -8.5 -16 A 8.5 8.5 0 1 1 8.5 -16 C 8.5 -10.5 2 -4.5 0 0 Z"
                          fill="#ef4444"
                          stroke="var(--bg-canvas)"
                          strokeWidth="1.4"
                        />
                        <circle cx="0" cy="-16" r="3" fill="#ffffff" />
                      </g>
                    </svg>
                  </div>

                  <div className="flex shrink-0 items-center justify-center gap-x-3 font-mono text-[8.5px] sm:text-[9.5px] text-[var(--text-secondary)]">
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
                      <span className="h-2 w-2 shrink-0 rounded-[2px] bg-[var(--signal-bull)]" />
                      Main Hub
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
                      <span
                        className="h-2 w-2 shrink-0 rounded-[2px]"
                        style={{
                          backgroundColor:
                            "color-mix(in srgb, var(--signal-bull) 44%, var(--bg-canvas))",
                        }}
                      />
                      Smaller Hub
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-[var(--text-primary)]">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#ef4444]" />
                      HQ: {footprint.hqCity}
                    </span>
                  </div>
                </>
              );
            })() : (
              <div className={`${subCard} flex flex-1 items-center justify-center p-4 text-center`}>
                <p className="text-xs text-[var(--text-muted)]">
                  Pan-India operations across {info.industry}.
                </p>
              </div>
            )}
          </div>

          <CardFooter />
        </article>

        {/* ════════════════════════════════════════════════════════════════
            SLIDE 4: WHERE REVENUE GOES? (ZERO CLIPPING, CLEAN TABLE)
           ════════════════════════════════════════════════════════════════ */}
        <article className={cardShell} style={gridBgStyle}>
          <StepperHeader activeLabel="Revenue" />

          <div className="my-1.5 flex min-h-0 flex-1 flex-col justify-between gap-2">
            <div className="flex shrink-0 items-baseline justify-between gap-2">
              <div className="min-w-0">
                <h3 className="whitespace-nowrap font-display text-[18px] sm:text-[22px] font-bold tracking-[-0.03em] text-[var(--text-primary)] leading-none">
                  Where revenue goes?
                </h3>
                <p className="mt-1 whitespace-nowrap font-mono text-[8.5px] sm:text-[9.5px] text-[var(--text-muted)]">
                  Every ₹100 earned in {info.periodLabel}
                </p>
              </div>
              {info.revenueSplit && (
                <span className="shrink-0 font-mono text-[11.5px] sm:text-[13px] font-bold tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                  {fmtCompactMcap(info.revenueSplit.revenueCr)}
                </span>
              )}
            </div>

            {info.displayRevSegments.length > 0 ? (() => {
              const topSegs = info.displayRevSegments.filter((s) => s.key !== "profit");
              const profitSeg = info.displayRevSegments.find((s) => s.key === "profit");

              const renderCard = (seg: (typeof info.displayRevSegments)[number]) => (
                <div
                  key={seg.key}
                  className="flex w-full items-center justify-end gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-right"
                >
                  <div className="min-w-0">
                    <p className="text-[10.5px] sm:text-[11.5px] font-semibold text-[var(--text-primary)] leading-tight truncate">
                      {seg.label}
                    </p>
                    <p className="mt-0.5 text-[8px] sm:text-[8.5px] text-[var(--text-muted)] leading-tight truncate">
                      {seg.note}
                    </p>
                  </div>
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                    style={{ backgroundColor: seg.color }}
                  />
                </div>
              );

              return (
                <div className="flex flex-1 min-h-0 flex-col gap-1.5">
                  <div className="grid flex-1 min-h-0 grid-cols-[94px_minmax(0,1fr)] sm:grid-cols-[112px_minmax(0,1fr)] gap-x-2.5 sm:gap-x-3 gap-y-1.5 items-stretch">
                    {/* Row 1, Col 1: Vertical expense bar stack */}
                    {topSegs.length > 0 && (
                      <div className="flex h-full min-h-0 w-full flex-col gap-[2px] overflow-hidden rounded-t-[6px]">
                        {topSegs.map((seg) => (
                          <div
                            key={seg.key}
                            style={{
                              flexGrow: seg.flexGrow,
                              flexBasis: 0,
                              backgroundColor: seg.color,
                            }}
                            className="flex min-h-[18px] sm:min-h-[22px] w-full items-center justify-center px-1"
                          >
                            <span
                              className={`font-display text-[10px] sm:text-[11.5px] font-bold leading-none tabular-nums whitespace-nowrap ${seg.textClass}`}
                            >
                              {seg.pct.toFixed(1)}%
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Row 1, Col 2: Right-aligned expense detail cards */}
                    {topSegs.length > 0 && (
                      <div className="flex h-full min-h-0 min-w-0 flex-col justify-between gap-1.5">
                        {topSegs.map(renderCard)}
                      </div>
                    )}

                    {/* Row 2, Col 1: Net Profit vertical block */}
                    {profitSeg && (
                      <div
                        style={{
                          backgroundColor: profitSeg.color,
                          minHeight: `${Math.max(40, Math.min(64, Math.round(profitSeg.pct * 1.9)))}px`,
                        }}
                        className="flex w-full flex-col items-center justify-center rounded-b-[6px] px-1 py-1.5"
                      >
                        <span
                          className={`font-display text-[11px] sm:text-[12.5px] font-bold leading-none tabular-nums whitespace-nowrap ${profitSeg.textClass}`}
                        >
                          {profitSeg.pct.toFixed(1)}%
                        </span>
                        <span
                          className={`mt-0.5 text-[8.5px] sm:text-[9.5px] font-bold leading-none whitespace-nowrap ${profitSeg.textClass}`}
                        >
                          Profit
                        </span>
                      </div>
                    )}

                    {/* Row 2, Col 2: Net Profit detail card */}
                    {profitSeg && (
                      <div className="flex min-w-0 items-center">
                        {renderCard(profitSeg)}
                      </div>
                    )}
                  </div>

                  {info.revenueSplit && !info.revenueSplit.isProfit && (
                    <div className="flex shrink-0 items-center justify-between gap-2 rounded-[6px] border border-[#ef4444]/40 bg-[#ef4444]/10 px-2.5 py-1 text-[9.5px]">
                      <span className="font-semibold text-[var(--signal-bear)]">
                        Net Loss: −{info.revenueSplit.lossPct.toFixed(1)}%
                      </span>
                      <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                        {fmtCompactMcap(info.revenueSplit.netCr)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })() : (
              <div className={`${subCard} flex flex-1 items-center justify-center p-4 text-xs text-[var(--text-muted)]`}>
                Revenue split unavailable.
              </div>
            )}
          </div>

          <CardFooter />
        </article>

        {/* ════════════════════════════════════════════════════════════════
            SLIDE 5: PHASE & 3 HEALTH PROOFS (TIGHT, COHESIVE RHYTHM)
           ════════════════════════════════════════════════════════════════ */}
        <article className={cardShell} style={gridBgStyle}>
          <StepperHeader activeLabel="Phase" />

          <div className="my-1.5 flex min-h-0 flex-1 flex-col justify-center gap-2">
            {/* Row 1: 2 mini sparkline proof cards */}
            <div className="grid grid-cols-2 gap-2">
              <div className={`${subCard} p-2.5 sm:p-3`}>
                <div className="flex items-center gap-1">
                  <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-[var(--text-primary)] font-mono text-[7.5px] font-bold text-[var(--bg-canvas)]">
                    1
                  </span>
                  <span className="whitespace-nowrap text-[8.5px] sm:text-[10px] font-bold text-[var(--text-primary)]">
                    Revenue growing?
                  </span>
                </div>
                <p className="mt-1 text-[10px] sm:text-[11px] leading-tight whitespace-nowrap">
                  <span
                    className={`font-bold ${
                      isGrowing ? "text-[var(--signal-bull)]" : "text-[var(--signal-bear)]"
                    }`}
                  >
                    {isGrowing ? "Yes." : "Slowing."}
                  </span>{" "}
                  <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                    {fmtCompactMcap(info.latestRev)}
                  </span>
                </p>
                {revLine && (
                  <svg
                    viewBox="0 0 134 32"
                    className="mt-1.5 h-7 sm:h-8 w-full overflow-visible"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id={`rv-${uid}`} x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="0%"
                          stopColor={isGrowing ? "var(--signal-bull)" : "var(--signal-bear)"}
                          stopOpacity="0.25"
                        />
                        <stop
                          offset="100%"
                          stopColor={isGrowing ? "var(--signal-bull)" : "var(--signal-bear)"}
                          stopOpacity="0.0"
                        />
                      </linearGradient>
                    </defs>
                    <path d={revArea} fill={`url(#rv-${uid})`} />
                    <path
                      d={revLine}
                      fill="none"
                      stroke={isGrowing ? "var(--signal-bull)" : "var(--signal-bear)"}
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {revEnd && (
                      <circle
                        cx={revEnd.x}
                        cy={revEnd.y}
                        r="2.6"
                        fill={isGrowing ? "var(--signal-bull)" : "var(--signal-bear)"}
                      />
                    )}
                  </svg>
                )}
                <div className="mt-1 flex items-center justify-between gap-1 font-mono text-[7px] sm:text-[8px] text-[var(--text-muted)]">
                  <span className="whitespace-nowrap">
                    {info.firstYear && info.lastYear && info.firstYear !== info.lastYear
                      ? `${info.firstYear}–${info.lastYear}`
                      : (info.lastYear ?? info.firstYear ?? "")}
                  </span>
                  <span className="whitespace-nowrap font-semibold text-[var(--text-secondary)]">
                    {info.revGrowth !== null
                      ? `${info.revGrowth > 0 ? "+" : ""}${info.revGrowth.toFixed(1)}% YoY`
                      : ""}
                  </span>
                </div>
              </div>

              <div className={`${subCard} p-2.5 sm:p-3`}>
                <div className="flex items-center gap-1">
                  <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-[var(--text-primary)] font-mono text-[7.5px] font-bold text-[var(--bg-canvas)]">
                    2
                  </span>
                  <span className="whitespace-nowrap text-[8.5px] sm:text-[10px] font-bold text-[var(--text-primary)]">
                    Is it profitable?
                  </span>
                </div>
                <p className="mt-1 text-[10px] sm:text-[11px] leading-tight whitespace-nowrap">
                  <span
                    className={`font-bold ${
                      isProfitable ? "text-[var(--signal-bull)]" : "text-[var(--signal-bear)]"
                    }`}
                  >
                    {isProfitable ? "Yes." : "No."}
                  </span>{" "}
                  <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                    {fmtCompactMcap(info.latestProfit)}
                  </span>
                </p>
                {profitLine && (
                  <svg
                    viewBox="0 0 134 32"
                    className="mt-1.5 h-7 sm:h-8 w-full overflow-visible"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id={`pf-${uid}`} x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="0%"
                          stopColor={isProfitable ? "var(--signal-bull)" : "var(--signal-bear)"}
                          stopOpacity="0.25"
                        />
                        <stop
                          offset="100%"
                          stopColor={isProfitable ? "var(--signal-bull)" : "var(--signal-bear)"}
                          stopOpacity="0.0"
                        />
                      </linearGradient>
                    </defs>
                    <path d={profitArea} fill={`url(#pf-${uid})`} />
                    <path
                      d={profitLine}
                      fill="none"
                      stroke={isProfitable ? "var(--signal-bull)" : "var(--signal-bear)"}
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {profitEnd && (
                      <circle
                        cx={profitEnd.x}
                        cy={profitEnd.y}
                        r="2.6"
                        fill={isProfitable ? "var(--signal-bull)" : "var(--signal-bear)"}
                      />
                    )}
                  </svg>
                )}
                <div className="mt-1 flex items-center justify-between gap-1 font-mono text-[7px] sm:text-[8px] text-[var(--text-muted)]">
                  <span className="whitespace-nowrap">
                    {info.firstYear && info.lastYear && info.firstYear !== info.lastYear
                      ? `${info.firstYear}–${info.lastYear}`
                      : (info.lastYear ?? info.firstYear ?? "")}
                  </span>
                  <span className="whitespace-nowrap font-semibold text-[var(--text-secondary)]">
                    {info.margin !== null ? `${info.margin.toFixed(1)}% margin` : ""}
                  </span>
                </div>
              </div>
            </div>

            {/* Row 2: Proof #3 Returning cash? */}
            <div className={`${subCard} px-2.5 sm:px-3 py-2 flex items-center justify-between gap-2`}>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-[var(--text-primary)] font-mono text-[7.5px] font-bold text-[var(--bg-canvas)]">
                  3
                </span>
                <span className="whitespace-nowrap text-[9px] sm:text-[10.5px] font-bold text-[var(--text-primary)]">
                  Returning cash?
                </span>
                <span
                  className={`whitespace-nowrap text-[9px] sm:text-[10.5px] font-bold ${
                    info.hasDividends ? "text-[var(--signal-bull)]" : "text-[var(--text-muted)]"
                  }`}
                >
                  {info.hasDividends ? "Yes." : "Reinvesting."}
                </span>
              </div>
              <span className="shrink-0 whitespace-nowrap font-mono text-[8.5px] sm:text-[10px] font-semibold tabular-nums text-[var(--text-secondary)]">
                {info.hasDividends && info.divYield !== null
                  ? `${info.divYield.toFixed(2)}% yield${info.divStreak > 1 ? ` · ${info.divStreak}Y` : ""}`
                  : "0% div"}
              </span>
            </div>

            {/* Row 3: Framed 5-Phase S-Curve Lifecycle Card */}
            <div className="rounded-[10px] border-[1.5px] border-[var(--signal-bull)]/75 bg-[var(--bg-surface)] px-3 py-2.5 space-y-2">
              <div>
                <h4 className="font-display text-[12.5px] sm:text-[14px] font-bold tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
                  {info.shortName} is in Phase {info.phaseNum}: {info.phaseInfo.name}
                </h4>
                <p className="mt-0.5 text-[9px] sm:text-[9.5px] leading-snug text-[var(--text-secondary)]">
                  {info.phaseInfo.summary}
                </p>
              </div>

              <div className="grid grid-cols-5 gap-1 text-center">
                {PHASE_META.map((ps) => {
                  const active = ps.num === info.phaseNum;
                  return (
                    <div key={ps.num} className="flex flex-col items-center">
                      <span
                        className={`flex h-4 w-4 sm:h-4.5 sm:w-4.5 items-center justify-center rounded-full font-mono text-[8px] font-bold ${
                          active
                            ? "bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                            : "border border-[var(--border-strong)] text-[var(--text-muted)]"
                        }`}
                      >
                        {ps.num}
                      </span>
                      <span
                        className={`mt-0.5 text-[7px] sm:text-[7.5px] leading-tight whitespace-nowrap ${
                          active
                            ? "font-bold text-[var(--text-primary)]"
                            : "text-[var(--text-muted)]"
                        }`}
                      >
                        {ps.short}
                      </span>
                    </div>
                  );
                })}
              </div>

              <svg
                viewBox="0 0 300 40"
                className="h-8 sm:h-10 w-full"
                aria-hidden="true"
              >
                <rect
                  x={(info.phaseNum - 1) * 60}
                  y="0"
                  width="60"
                  height="40"
                  rx="4"
                  fill="var(--signal-bull)"
                  fillOpacity="0.1"
                />
                {[60, 120, 180, 240].map((x) => (
                  <line
                    key={x}
                    x1={x}
                    y1="2"
                    x2={x}
                    y2="38"
                    stroke="var(--border-subtle)"
                    strokeWidth="0.8"
                  />
                ))}
                <line
                  x1="2"
                  y1="26"
                  x2="298"
                  y2="26"
                  stroke="var(--border-strong)"
                  strokeWidth="0.7"
                  strokeDasharray="2 2"
                />
                <path
                  d="M 4 25 C 60 24, 110 18, 175 10 C 208 6, 232 5, 244 5"
                  fill="none"
                  stroke="var(--signal-bull)"
                  strokeWidth="1.9"
                  strokeOpacity="0.65"
                />
                <path
                  d="M 244 5 Q 272 5 296 13"
                  fill="none"
                  stroke="var(--signal-bear)"
                  strokeWidth="1.5"
                  strokeDasharray="3 2.5"
                  strokeOpacity="0.65"
                />
                <path
                  d="M 4 27 Q 48 36 96 31 C 132 26, 172 17, 244 13"
                  fill="none"
                  stroke="var(--signal-bull)"
                  strokeWidth="2.1"
                />
                <path
                  d="M 244 13 Q 272 14 296 21"
                  fill="none"
                  stroke="var(--signal-bear)"
                  strokeWidth="1.5"
                  strokeDasharray="3 2.5"
                  strokeOpacity="0.65"
                />
                <path
                  d="M 180 27 Q 210 21 244 20"
                  fill="none"
                  stroke="#818cf8"
                  strokeWidth="1.9"
                />
                <path
                  d="M 244 20 Q 272 21 296 27"
                  fill="none"
                  stroke="var(--signal-bear)"
                  strokeWidth="1.3"
                  strokeDasharray="3 2.5"
                  strokeOpacity="0.55"
                />
              </svg>
            </div>
          </div>

          <CardFooter />
        </article>

        {/* ════════════════════════════════════════════════════════════════
            SLIDE 6: DEBT TO EQUITY & P/E RATIO (ZERO HEADING CLIPPING)
           ════════════════════════════════════════════════════════════════ */}
        <article className={cardShell} style={gridBgStyle}>
          <StepperHeader activeLabel="Safety" />

          <div className="my-1.5 flex min-h-0 flex-1 flex-col justify-between gap-2">
            <h3 className="shrink-0 font-display text-[20px] sm:text-[23px] font-bold tracking-[-0.03em] text-[var(--text-primary)] leading-none">
              Debt &amp; P/E Ratio
            </h3>

            {/* Card 1: Debt to Equity */}
            <div className={`${subCard} p-2.5 sm:p-3.5 space-y-2`}>
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
                    Debt to Equity
                  </p>
                  <p className="mt-0.5 font-mono text-[18px] sm:text-[21px] font-bold tabular-nums leading-none text-[var(--text-primary)]">
                    {info.deRatio !== null ? `${info.deRatio.toFixed(2)}×` : "—"}
                  </p>
                </div>
                <span
                  className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[8.5px] font-bold ${
                    info.isFinancial
                      ? "bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                      : info.deRatio !== null && info.deRatio <= 0.5
                        ? "bg-[var(--signal-bull)]/15 text-[var(--signal-bull)]"
                        : info.deRatio !== null && info.deRatio <= 1.2
                          ? "bg-[#eab308]/15 text-[#eab308]"
                          : "bg-[var(--signal-bear)]/15 text-[var(--signal-bear)]"
                  }`}
                >
                  {info.isFinancial
                    ? "Bank / Lender"
                    : info.deRatio === null
                      ? "N/A"
                      : info.deRatio <= 0.5
                        ? "Low Debt"
                        : info.deRatio <= 1.2
                          ? "Moderate"
                          : "High Leverage"}
                </span>
              </div>

              {info.equityPct !== null && info.debtPct !== null ? (
                <>
                  <div className="flex h-6 sm:h-7 w-full gap-[2px] overflow-hidden rounded-[6px]">
                    <div
                      style={{
                        width: `${info.equityPct}%`,
                        backgroundColor: "var(--signal-bull)",
                      }}
                      className="flex items-center justify-center"
                    >
                      {info.equityPct >= 18 && (
                        <span className="font-mono text-[10px] font-bold text-[#09090b] tabular-nums">
                          {info.equityPct.toFixed(0)}%
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        width: `${info.debtPct}%`,
                        backgroundColor: "var(--signal-bear)",
                      }}
                      className="flex items-center justify-center"
                    >
                      {info.debtPct >= 18 && (
                        <span className="font-mono text-[10px] font-bold text-white tabular-nums">
                          {info.debtPct.toFixed(0)}%
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 font-mono text-[8.5px] sm:text-[9px] text-[var(--text-muted)] tabular-nums">
                    <span className="whitespace-nowrap">Equity {fmtCompactMcap(info.equity)}</span>
                    <span className="whitespace-nowrap">Debt {fmtCompactMcap(info.debt)}</span>
                  </div>
                </>
              ) : (
                <p className="text-[10.5px] text-[var(--text-muted)]">Balance sheet data unavailable.</p>
              )}
            </div>

            {/* Card 2: P/E Ratio vs Historical Median */}
            <div className={`${subCard} p-2.5 sm:p-3.5 space-y-2`}>
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
                    Price to Earnings (P/E)
                  </p>
                  <div className="mt-0.5 flex items-baseline gap-1.5">
                    <span className="font-mono text-[18px] sm:text-[21px] font-bold tabular-nums leading-none text-[var(--text-primary)]">
                      {info.pe !== null ? `${info.pe.toFixed(1)}×` : "—"}
                    </span>
                    {info.peBand && (
                      <span className="whitespace-nowrap font-mono text-[8.5px] sm:text-[9px] text-[var(--text-muted)] tabular-nums">
                        vs {info.peBand.q50.toFixed(1)}× med
                      </span>
                    )}
                  </div>
                </div>
                {info.pe !== null && info.peBand && (
                  <span
                    className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[8.5px] font-bold ${
                      info.pe <= info.peBand.q50
                        ? "bg-[var(--signal-bull)]/15 text-[var(--signal-bull)]"
                        : "bg-[#eab308]/15 text-[#eab308]"
                    }`}
                  >
                    {info.pe <= info.peBand.q50 ? "Below Median" : "Above Median"}
                  </span>
                )}
              </div>

              {info.pe !== null && info.peBand ? (() => {
                const peTrackPos = Math.max(
                  4,
                  Math.min(96, estimateBandPercentile(info.pe, info.peBand))
                );
                return (
                  <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-3 py-2.5">
                    <div className="relative h-2 rounded-full">
                      <div
                        className="h-full w-full rounded-full"
                        style={{
                          background:
                            "linear-gradient(90deg, #43B36A 0%, #D9AD45 50%, #E05252 100%)",
                        }}
                      />
                      <div
                        className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                        style={{ left: `${peTrackPos}%` }}
                      >
                        <span className="block h-4 w-4 rounded-full bg-[var(--text-primary)] ring-2 ring-[var(--bg-surface)]" />
                      </div>
                    </div>

                    <div className="mt-2 grid grid-cols-5 text-[8px] sm:text-[9px] font-mono tabular-nums text-[var(--text-muted)]">
                      <div className="text-left text-[var(--text-secondary)] font-medium whitespace-nowrap">
                        {info.peBand.q10.toFixed(1)}×
                      </div>
                      <div className="text-center text-[var(--text-secondary)] font-medium whitespace-nowrap">
                        {info.peBand.q30.toFixed(1)}×
                      </div>
                      <div className="text-center text-[var(--text-primary)] font-bold whitespace-nowrap">
                        {info.peBand.q50.toFixed(1)}×
                      </div>
                      <div className="text-center text-[var(--text-secondary)] font-medium whitespace-nowrap">
                        {info.peBand.q70.toFixed(1)}×
                      </div>
                      <div className="text-right text-[var(--text-secondary)] font-medium whitespace-nowrap">
                        {info.peBand.q90.toFixed(1)}×
                      </div>
                    </div>
                  </div>
                );
              })() : null}

              <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-1.5 font-mono text-[8.5px] sm:text-[9px] text-[var(--text-muted)] tabular-nums">
                <span className="whitespace-nowrap">P/B {info.pb !== null ? `${info.pb.toFixed(1)}×` : "—"}</span>
                <span className="whitespace-nowrap">ROE {info.roe !== null ? `${info.roe.toFixed(1)}%` : "—"}</span>
                <span className="whitespace-nowrap">
                  Div {info.divYield !== null ? `${info.divYield.toFixed(2)}%` : "—"}
                </span>
              </div>
            </div>
          </div>

          <CardFooter />
        </article>

        {/* ════════════════════════════════════════════════════════════════
            SLIDE 7: YEARLY RETURN & QUARTERLY MOMENTUM (TIGHT & FULL)
           ════════════════════════════════════════════════════════════════ */}
        <article className={cardShell} style={gridBgStyle}>
          <StepperHeader activeLabel="Returns" />

          <div className="my-1.5 flex min-h-0 flex-1 flex-col justify-center gap-2 overflow-hidden">
            {/* Card 1: Bloomberg/FT Minimalist Yearly Returns */}
            <div className={`${subCard} p-2.5 sm:p-3 space-y-1.5`}>
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <h4 className="whitespace-nowrap font-display text-[13px] sm:text-[15px] font-bold tracking-[-0.02em] text-[var(--text-primary)] leading-none">
                    Yearly Returns
                  </h4>
                  {info.annualReturns.length > 0 && (
                    <span className="whitespace-nowrap font-mono text-[8px] sm:text-[8.5px] text-[var(--text-muted)]">
                      {info.annualReturns[0].year}–
                      {info.annualReturns[info.annualReturns.length - 1].year}
                    </span>
                  )}
                </div>
                {info.avgAnnualReturn !== null && (
                  <div className="flex items-baseline gap-1 font-mono tabular-nums">
                    <span className="text-[8.5px] uppercase text-[var(--text-muted)]">
                      Avg
                    </span>
                    <span
                      className={`text-[12.5px] sm:text-[14px] font-bold leading-none ${
                        info.avgAnnualReturn >= 0
                          ? "text-[var(--signal-bull)]"
                          : "text-[var(--signal-bear)]"
                      }`}
                    >
                      {info.avgAnnualReturn > 0 ? "+" : ""}
                      {info.avgAnnualReturn.toFixed(1)}%
                    </span>
                  </div>
                )}
              </div>

              {info.annualReturns.length >= 2 ? (() => {
                const maxPos = Math.max(
                  0,
                  ...info.annualReturns.map((r) => (r.pct > 0 ? r.pct : 0))
                );
                const maxNeg = Math.max(
                  0,
                  ...info.annualReturns.map((r) => (r.pct < 0 ? Math.abs(r.pct) : 0))
                );
                const hasPos = maxPos > 0;
                const hasNeg = maxNeg > 0;
                const totalPx = 62;
                const posPx = hasPos
                  ? hasNeg
                    ? Math.max(22, Math.round((maxPos / (maxPos + maxNeg)) * totalPx))
                    : totalPx
                  : 0;
                const negPx = hasNeg ? Math.max(20, totalPx - posPx) : 0;

                return (
                  <div
                    className="grid items-stretch gap-1 pt-1"
                    style={{
                      gridTemplateColumns: `repeat(${info.annualReturns.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {info.annualReturns.map((r) => {
                      const isPos = r.pct >= 0;
                      const isYtd = Boolean(r.ytd);
                      const barH = Math.max(
                        4,
                        Math.round(
                          isPos
                            ? maxPos > 0
                              ? (r.pct / maxPos) * posPx
                              : 0
                            : maxNeg > 0
                              ? (Math.abs(r.pct) / maxNeg) * negPx
                              : 0
                        )
                      );
                      return (
                        <div
                          key={r.year}
                          className="flex flex-col items-center min-w-0"
                        >
                          {hasPos && (
                            <div
                              className="flex w-full flex-col items-center justify-end"
                              style={{ height: `${posPx + 13}px` }}
                            >
                              {isPos && (
                                <>
                                  <span className="mb-0.5 font-mono text-[6.5px] sm:text-[7.5px] font-semibold tabular-nums leading-none text-[var(--text-secondary)]">
                                    {fmtShortPct(r.pct)}
                                  </span>
                                  <div
                                    style={{
                                      height: `${barH}px`,
                                      backgroundImage: isYtd
                                        ? "repeating-linear-gradient(-45deg, var(--signal-bull), var(--signal-bull) 3px, color-mix(in srgb, var(--signal-bull) 58%, transparent) 3px, color-mix(in srgb, var(--signal-bull) 58%, transparent) 5px)"
                                        : undefined,
                                    }}
                                    className="w-full max-w-[18px] rounded-t-[2px] bg-[var(--signal-bull)]"
                                  />
                                </>
                              )}
                            </div>
                          )}
                          <div className="h-px w-[calc(100%+4px)] bg-[var(--text-primary)]/30" />
                          {hasNeg && (
                            <div
                              className="flex w-full flex-col items-center justify-start"
                              style={{ height: `${negPx + 13}px` }}
                            >
                              {!isPos && (
                                <>
                                  <div
                                    style={{
                                      height: `${barH}px`,
                                      backgroundImage: isYtd
                                        ? "repeating-linear-gradient(-45deg, var(--signal-bear), var(--signal-bear) 3px, color-mix(in srgb, var(--signal-bear) 58%, transparent) 3px, color-mix(in srgb, var(--signal-bear) 58%, transparent) 5px)"
                                        : undefined,
                                    }}
                                    className="w-full max-w-[18px] rounded-b-[2px] bg-[var(--signal-bear)]"
                                  />
                                  <span className="mt-0.5 font-mono text-[6.5px] sm:text-[7.5px] font-semibold tabular-nums leading-none text-[var(--signal-bear)]">
                                    {fmtShortPct(r.pct)}
                                  </span>
                                </>
                              )}
                            </div>
                          )}
                          <span
                            className={`mt-1.5 font-mono text-[7px] sm:text-[8px] tabular-nums leading-none ${
                              isYtd
                                ? "font-bold text-[var(--text-primary)]"
                                : "text-[var(--text-muted)]"
                            }`}
                          >
                            &apos;{String(r.year).slice(2)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                );
              })() : (
                <p className="text-[10px] text-[var(--text-muted)]">Insufficient history.</p>
              )}
            </div>

            {/* Card 2: Quarterly Momentum */}
            <div className={`${subCard} p-2.5 sm:p-3 space-y-1.5`}>
              <div className="flex items-center justify-between gap-1.5">
                <h4 className="whitespace-nowrap font-display text-[12.5px] sm:text-[14.5px] font-bold tracking-[-0.02em] text-[var(--text-primary)] leading-none">
                  Quarterly Momentum
                </h4>
                <div className="flex shrink-0 items-center gap-1 font-mono text-[8px] sm:text-[8.5px] font-bold tabular-nums">
                  {info.qRevDeltaPct !== null && (
                    <span
                      className={`whitespace-nowrap rounded-full px-1.5 py-[1px] ${
                        info.qRevDeltaPct >= 0
                          ? "bg-[var(--signal-bull)]/15 text-[var(--signal-bull)]"
                          : "bg-[var(--signal-bear)]/15 text-[var(--signal-bear)]"
                      }`}
                    >
                      Rev {fmtShortPct(info.qRevDeltaPct)}
                    </span>
                  )}
                  {info.qProfDeltaPct !== null && (
                    <span
                      className={`whitespace-nowrap rounded-full px-1.5 py-[1px] ${
                        info.qProfDeltaPct >= 0
                          ? "bg-[var(--signal-bull)]/15 text-[var(--signal-bull)]"
                          : "bg-[var(--signal-bear)]/15 text-[var(--signal-bear)]"
                      }`}
                    >
                      Prof {fmtShortPct(info.qProfDeltaPct)}
                    </span>
                  )}
                </div>
              </div>

              {info.quarters.length >= 2 ? (() => {
                const maxRev = Math.max(...info.quarters.map((q) => q.revenue), 1);
                return (
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-4 gap-2 pt-0.5">
                      {info.quarters.map((q, idx) => {
                        const revH = Math.max(9, Math.round((q.revenue / maxRev) * 42));
                        const profH =
                          q.profit > 0
                            ? Math.max(5, Math.round((q.profit / maxRev) * 42))
                            : 4;
                        const isLatest = idx === info.quarters.length - 1;
                        return (
                          <div key={q.label} className="flex flex-col items-center">
                            <div className="flex h-[44px] items-end gap-1.5">
                              <div
                                style={{ height: `${revH}px` }}
                                className="w-3.5 sm:w-4 rounded-t-[2px] bg-[var(--text-primary)]/28"
                              />
                              <div
                                style={{ height: `${profH}px` }}
                                className={`w-3.5 sm:w-4 rounded-t-[2px] ${
                                  q.profit >= 0
                                    ? "bg-[var(--signal-bull)]"
                                    : "bg-[var(--signal-bear)]"
                                }`}
                              />
                            </div>
                            <span
                              className={`mt-1.5 font-mono text-[7.5px] sm:text-[8.5px] leading-none tabular-nums whitespace-nowrap ${
                                isLatest
                                  ? "font-bold text-[var(--text-primary)]"
                                  : "text-[var(--text-muted)]"
                              }`}
                            >
                              {q.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-end gap-3 font-mono text-[7.5px] text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-[1px] bg-[var(--text-primary)]/35" />
                        Revenue
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-[1px] bg-[var(--signal-bull)]" />
                        Profit
                      </span>
                    </div>
                  </div>
                );
              })() : (
                <p className="text-[10px] text-[var(--text-muted)]">Quarterly results unavailable.</p>
              )}
            </div>
          </div>

          <CardFooter />
        </article>

        {/* ════════════════════════════════════════════════════════════════
            SLIDE 8: VALUATION (5Y BAND CHART + PRICE TAG GAUGE)
           ════════════════════════════════════════════════════════════════ */}
        <article className={cardShell} style={gridBgStyle}>
          <StepperHeader activeLabel="Valuation" />

          <div className="my-1.5 flex min-h-0 flex-1 flex-col justify-between gap-2">
            <div className="flex shrink-0 items-baseline justify-between gap-2">
              <h3 className="whitespace-nowrap font-display text-[20px] sm:text-[23px] font-bold tracking-[-0.03em] text-[var(--text-primary)] leading-none">
                Valuation
              </h3>
              <span className="whitespace-nowrap font-mono text-[8.5px] sm:text-[10px] text-[var(--text-muted)] tabular-nums">
                <strong className="text-[var(--text-primary)]">
                  {info.priceTag.multipleText}
                </strong>{" "}
                vs {info.priceTag.medianText}
              </span>
            </div>

            {/* Card 1: 5Y Colored Valuation Band Chart */}
            <div className={`${subCard} p-2.5 sm:p-3 space-y-1`}>
              <div className="flex items-center justify-between gap-2">
                <span className="whitespace-nowrap text-[9.5px] sm:text-[10.5px] font-bold text-[var(--text-primary)]">
                  Where is {info.priceTag.metricName} today?
                </span>
                <span className="whitespace-nowrap font-mono text-[8px] text-[var(--text-muted)]">
                  5 years
                </span>
              </div>

              {info.activeBand && info.coverPts.length >= 4 ? (() => {
                const b = info.activeBand;
                const minV = Math.min(b.price_at_q10 * 0.9, ...info.coverPts);
                const maxV = Math.max(b.price_at_q90 * 1.08, ...info.coverPts);
                const span = Math.max(1, maxV - minV);
                const plotW = 228;
                const plotH = 98;
                const toY = (val: number) =>
                  Math.max(0, Math.min(plotH, plotH - ((val - minV) / span) * plotH));

                const y90 = toY(b.price_at_q90);
                const y70 = toY(b.price_at_q70);
                const y50 = toY(b.price_at_q50);
                const y30 = toY(b.price_at_q30);
                const y10 = toY(b.price_at_q10);

                const pathD = info.coverPts
                  .map((v, i) => {
                    const x = (i / (info.coverPts.length - 1)) * plotW;
                    const y = toY(v);
                    return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(" ");
                const lastY = toY(info.coverPts[info.coverPts.length - 1]);

                return (
                  <svg
                    viewBox="0 0 326 110"
                    className="w-full h-[106px] sm:h-[118px] overflow-visible"
                    aria-hidden="true"
                  >
                    <g transform="translate(42, 4)">
                      <rect x="0" y="0" width={plotW} height={y70} fill="#ef4444" fillOpacity="0.16" />
                      <rect x="0" y={y70} width={plotW} height={Math.max(0, y30 - y70)} fill="#eab308" fillOpacity="0.14" />
                      <rect x="0" y={y30} width={plotW} height={Math.max(0, plotH - y30)} fill="#22c55e" fillOpacity="0.16" />

                      <line
                        x1="0"
                        y1={y50}
                        x2={plotW}
                        y2={y50}
                        stroke="var(--text-muted)"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />

                      <path
                        d={pathD}
                        fill="none"
                        stroke="var(--text-primary)"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle cx={plotW} cy={lastY} r="5.5" fill="#eab308" fillOpacity="0.28" />
                      <circle
                        cx={plotW}
                        cy={lastY}
                        r="2.8"
                        fill="#eab308"
                        stroke="var(--bg-surface)"
                        strokeWidth="1.5"
                      />
                    </g>

                    {[
                      { y: y90, mult: fmtMultAxis(b.q90), px: fmtWholeRupee(b.price_at_q90) },
                      { y: y50, mult: fmtMultAxis(b.q50), px: fmtWholeRupee(b.price_at_q50) },
                      { y: y10, mult: fmtMultAxis(b.q10), px: fmtWholeRupee(b.price_at_q10) },
                    ].map((row, i) => (
                      <g key={i}>
                        <text
                          x="36"
                          y={row.y + 7}
                          textAnchor="end"
                          fill="var(--text-muted)"
                          fontSize="8"
                          fontFamily="ui-monospace, monospace"
                        >
                          {row.mult}
                        </text>
                        <text
                          x="276"
                          y={row.y + 7}
                          textAnchor="start"
                          fill="var(--text-muted)"
                          fontSize="8"
                          fontFamily="ui-monospace, monospace"
                        >
                          {row.px}
                        </text>
                      </g>
                    ))}
                  </svg>
                );
              })() : (
                <div className="grid grid-cols-2 gap-2 py-4 font-mono text-center">
                  <div>
                    <p className="text-[8.5px] text-[var(--text-muted)]">52W Low</p>
                    <p className="mt-0.5 text-sm font-bold text-[var(--text-primary)]">{info.low52}</p>
                  </div>
                  <div>
                    <p className="text-[8.5px] text-[var(--text-muted)]">52W High</p>
                    <p className="mt-0.5 text-sm font-bold text-[var(--text-primary)]">{info.high52}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Card 2: Framed Price Tag Spectrum Gauge */}
            <div className="rounded-[10px] border-[1.5px] border-[var(--signal-bull)]/75 bg-[var(--bg-surface)] px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2 font-mono text-[9px] sm:text-[9.5px]">
                <span className="whitespace-nowrap font-bold text-[var(--text-primary)] tabular-nums">
                  Now {info.priceText}
                </span>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--text-primary)] px-2 py-[1.5px] text-[8px] sm:text-[8.5px] font-bold text-[var(--bg-canvas)]">
                  {info.priceTag.label}
                </span>
              </div>

              <div className="relative pt-1 pb-1">
                <div className="grid h-4 w-full grid-cols-4 gap-[2px] overflow-hidden rounded-[5px]">
                  <div className="flex items-center justify-center bg-[#22c55e]/28 text-[7.5px] font-bold text-[var(--signal-bull)]">
                    Cheap
                  </div>
                  <div className="flex items-center justify-center bg-[#84cc16]/25 text-[7.5px] font-bold text-[var(--text-primary)]">
                    Fair
                  </div>
                  <div className="flex items-center justify-center bg-[#eab308]/28 text-[7.5px] font-bold text-[#eab308]">
                    Rich
                  </div>
                  <div className="flex items-center justify-center bg-[#ef4444]/28 text-[7.5px] font-bold text-[var(--signal-bear)]">
                    Pricey
                  </div>
                </div>
                <span
                  style={{ left: `${info.valPct}%` }}
                  className="absolute top-0 h-6 w-[3px] -translate-x-1/2 rounded-full bg-[var(--text-primary)] shadow"
                />
              </div>

              <div className="flex items-center justify-between gap-2 font-mono text-[8px] sm:text-[8.5px] text-[var(--text-muted)] tabular-nums">
                <span className="whitespace-nowrap">52W Low {info.low52}</span>
                <span className="whitespace-nowrap">52W High {info.high52}</span>
              </div>
            </div>
          </div>

          <CardFooter />
        </article>

        {/* ════════════════════════════════════════════════════════════════
            SLIDE 9: CALM GALLERY CTA
           ════════════════════════════════════════════════════════════════ */}
        <article className={cardShell} style={gridBgStyle}>
          <div className="flex shrink-0 items-center">
            <span className="font-display text-[18px] sm:text-[21px] font-semibold tracking-[-0.055em] leading-none text-[var(--text-primary)] select-none">
              scripr.in
            </span>
          </div>

          <div className="space-y-4 sm:space-y-5">
            <h3 className="font-display text-[30px] sm:text-[36px] font-bold leading-[1.04] tracking-[-0.035em] text-[var(--text-primary)]">
              Every Indian stock,
              <br />
              <span className="text-[var(--text-muted)]">explained simple.</span>
              <br />
              Free.
            </h3>

            <Link
              href="/search?index=NIFTY500"
              prefetch={false}
              className="inline-flex whitespace-nowrap items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 font-display text-[13px] font-bold text-[var(--accent-contrast)] transition-opacity hover:opacity-90"
            >
              <span className="whitespace-nowrap">Visit scripr.in</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
          </div>

          <div className="shrink-0 space-y-1 border-t border-[var(--border-subtle)] pt-2.5">
            <p className="font-mono text-[9.5px] font-semibold text-[var(--text-secondary)]">
              500 NSE stocks · Bookmark for your next check.
            </p>
            <p className="text-[8.5px] leading-snug text-[var(--text-muted)]">
              Personal study notes only · Not SEBI-registered investment advice.
            </p>
          </div>
        </article>
      </div>

      {/* Dot indicators + primary Download All CTA */}
      <div className="flex flex-col items-center gap-4 pt-1">
        <div className="flex items-center justify-center gap-1.5">
          {STEP_LABELS.map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => scrollToSlide(i)}
              aria-label={`Go to ${label} slide`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                activeIdx === i
                  ? "w-6 bg-[var(--text-primary)]"
                  : "w-1.5 bg-[var(--border-strong)]"
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="pressable inline-flex items-center justify-center gap-2.5 rounded-full bg-[var(--accent)] px-6 py-3 font-display text-[13.5px] font-bold tracking-[-0.01em] text-[var(--accent-contrast)] shadow-[0_8px_22px_-8px_rgba(0,0,0,0.18)] dark:shadow-[0_12px_28px_-10px_rgba(0,0,0,0.55)] transition-all hover:opacity-92 disabled:opacity-60 cursor-pointer"
        >
          {downloading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : downloaded ? (
            <Check className="h-4 w-4" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          <span>
            {downloading
              ? "Preparing slides..."
              : downloaded
                ? "Saved all slides"
                : "Download all slides"}
          </span>
        </button>
      </div>
    </section>
  );
}
