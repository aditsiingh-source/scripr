"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
} from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { fmtCroreCompact, fmtPct, fmtPrice, fmtYearLabel } from "@/lib/format";
import { computeRevenueSplit } from "@/lib/revenueSplit";
import { getPriceTagVerdict, getStockHook, shortCompanyName } from "@/lib/story";
import type { StockDetail } from "@/lib/types";

const STEP_LABELS = [
  "Hook",
  "Business",
  "Split",
  "Phase",
  "Safety",
  "Price",
  "CTA",
] as const;

const PHASE_META: {
  num: number;
  name: string;
  short: string;
  summary: string;
  cx: number;
  cy: number;
}[] = [
  {
    num: 1,
    name: "Startup",
    short: "Startup",
    summary: "Proving the product, still burning or breaking even.",
    cx: 32,
    cy: 86,
  },
  {
    num: 2,
    name: "Hyper Growth",
    short: "Hyper\nGrowth",
    summary: "Sales accelerating fast as the market opens up.",
    cx: 96,
    cy: 64,
  },
  {
    num: 3,
    name: "Operating Leverage",
    short: "Operating\nLeverage",
    summary: "Profits growing faster than sales as scale kicks in.",
    cx: 160,
    cy: 34,
  },
  {
    num: 4,
    name: "Capital Return",
    short: "Capital\nReturn",
    summary: "Mature cash machine returning money via dividends or buybacks.",
    cx: 224,
    cy: 22,
  },
  {
    num: 5,
    name: "Decline",
    short: "Decline",
    summary: "Sales or margins under pressure — needs reinvention.",
    cx: 288,
    cy: 46,
  },
];

function buildLinePath(pts: number[], w: number, h: number, padY = 10): string {
  if (pts.length < 2) return "";
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const coords = pts.map((v, i) => ({
    x: (i / (pts.length - 1)) * w,
    y: h - padY - ((v - min) / span) * (h - padY * 2),
  }));
  if (coords.length === 2) {
    return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)} L ${coords[1].x.toFixed(1)} ${coords[1].y.toFixed(1)}`;
  }
  // Smooth quadratic midpoint Bezier curve
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 1; i < coords.length - 1; i++) {
    const xc = (coords[i].x + coords[i + 1].x) / 2;
    const yc = (coords[i].y + coords[i + 1].y) / 2;
    d += ` Q ${coords[i].x.toFixed(1)} ${coords[i].y.toFixed(1)} ${xc.toFixed(1)} ${yc.toFixed(1)}`;
  }
  const last = coords[coords.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

function getLastPoint(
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

function fmtEstimatedPrice(price: number | null): string {
  if (price === null || !Number.isFinite(price)) return "—";
  const step = price >= 10000 ? 100 : price >= 1000 ? 50 : price >= 100 ? 10 : 5;
  const est = Math.floor(price / step) * step;
  return `₹${est.toLocaleString("en-IN")}`;
}

function buildAreaPath(pts: number[], w: number, h: number, padY = 10): string {
  const line = buildLinePath(pts, w, h, padY);
  if (!line) return "";
  return `${line} L ${w} ${h} L 0 ${h} Z`;
}

export function OnePagerSnapshot({ stock }: { stock: StockDetail }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const info = useMemo(() => {
    const sym = stock.meta.symbol;
    const shortName = shortCompanyName(stock.meta.company_name);
    const priceTag = getPriceTagVerdict(stock);
    const revenueSplit = computeRevenueSplit(stock.financials.annual_income_cr);

    const latestBal =
      stock.financials.annual_balance_cr &&
      stock.financials.annual_balance_cr.length > 0
        ? stock.financials.annual_balance_cr[
            stock.financials.annual_balance_cr.length - 1
          ]
        : null;
    const rawDebt = stock.health.total_debt_cr ?? latestBal?.total_debt ?? null;
    const rawEquity = latestBal?.total_equity ?? null;
    const debt = Math.max(0, rawDebt ?? 0);
    const equity = Math.max(0, rawEquity ?? 0);
    const deTotal = debt + equity;
    const equityPct = deTotal > 0 ? (equity / deTotal) * 100 : null;
    const debtPct = deTotal > 0 ? (debt / deTotal) * 100 : null;
    const deRatio = equity > 0 ? debt / equity : null;

    const own = stock.ownership;
    const ownership = own
      ? [
          { label: "Promoters", pct: own.promoters_pct, color: "var(--text-primary)" },
          { label: "DIIs", pct: own.dii_pct, color: "var(--signal-info)" },
          { label: "FIIs", pct: own.fii_pct, color: "var(--bar-q-profit)" },
          { label: "Govt", pct: own.govt_pct, color: "#c89f54" },
          { label: "Public", pct: own.public_pct, color: "var(--text-muted)" },
        ].filter((s) => s.pct > 0)
      : [];

    const weeklyBars = (stock.price_history_weekly ?? []).filter(
      (b): b is typeof b & { close: number } => b.close !== null && b.close > 0
    );
    const hookBars = weeklyBars.slice(-260);
    const hookPts = hookBars.map((b) => b.close);
    const hookFirst = hookPts[0] ?? null;
    const hookLast = hookPts[hookPts.length - 1] ?? null;
    const hookReturnPct =
      hookFirst && hookLast ? ((hookLast - hookFirst) / hookFirst) * 100 : null;
    const yearsSpan = Math.max(1, Math.round(hookBars.length / 52));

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
    const margin = stock.health.profit_margin_pct;
    const roe = stock.health.roe_pct;
    const pe = stock.market.trailing_pe;

    const lifecycle = stock.stage_analysis.lifecycle;
    const phaseNum = Math.max(1, Math.min(5, lifecycle.phase_number ?? 3));
    const phaseInfo = PHASE_META.find((p) => p.num === phaseNum) ?? PHASE_META[2];

    const valPct =
      priceTag.percentile !== null
        ? Math.max(4, Math.min(96, priceTag.percentile))
        : 50;

    return {
      symbol: sym,
      shortName,
      industry: stock.meta.nse_industry,
      priceText:
        stock.market.current_price !== null
          ? fmtPrice(stock.market.current_price)
          : "—",
      mcapText:
        stock.market.market_cap_cr !== null
          ? fmtCroreCompact(stock.market.market_cap_cr)
          : "—",
      high52:
        stock.market.fifty_two_week_high !== null
          ? fmtPrice(stock.market.fifty_two_week_high)
          : "—",
      low52:
        stock.market.fifty_two_week_low !== null
          ? fmtPrice(stock.market.fifty_two_week_low)
          : "—",
      hook: getStockHook(stock),
      priceTag,
      valPct,
      periodLabel: revenueSplit?.periodLabel ?? "FY26",
      isFinancial: stock.meta.is_financial,
      metrics: [
        {
          label: "Market Cap",
          value:
            stock.market.market_cap_cr !== null
              ? fmtCroreCompact(stock.market.market_cap_cr)
              : "—",
          tone: undefined,
        },
        {
          label: "P/E Ratio",
          value: pe !== null ? pe.toFixed(1) : "—",
          tone: undefined,
        },
        {
          label: "ROE",
          value: roe !== null ? `${roe.toFixed(1)}%` : "—",
          tone: roe !== null && roe >= 15 ? ("bull" as const) : undefined,
        },
        {
          label: "Rev Growth",
          value:
            revGrowth !== null
              ? `${revGrowth > 0 ? "+" : ""}${revGrowth.toFixed(1)}%`
              : "—",
          tone:
            revGrowth !== null
              ? revGrowth >= 0
                ? ("bull" as const)
                : ("bear" as const)
              : undefined,
        },
        {
          label: "Net Margin",
          value: margin !== null ? `${margin.toFixed(1)}%` : "—",
          tone:
            margin !== null
              ? margin >= 10
                ? ("bull" as const)
                : margin < 0
                  ? ("bear" as const)
                  : undefined
              : undefined,
        },
        {
          label: stock.meta.is_financial ? "D/E (Bank)" : "Debt / Equity",
          value: deRatio !== null ? deRatio.toFixed(2) : "—",
          tone: undefined,
        },
      ],
      revenueSplit,
      equity,
      debt,
      equityPct,
      debtPct,
      deRatio,
      ownership,
      hookPts,
      hookReturnPct,
      hookPositive: hookReturnPct === null ? true : hookReturnPct >= 0,
      yearsSpan,
      revPts,
      profitPts,
      firstYear,
      lastYear,
      latestRev,
      latestProfit,
      revGrowth,
      phaseNum,
      phaseName: lifecycle.stage,
      phaseInfo,
      hasDividends: Boolean(stock.dividends?.has_dividends),
      divYield: stock.market.dividend_yield_pct,
    };
  }, [stock]);

  const scrollToSlide = (idx: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(STEP_LABELS.length - 1, idx));
    const child = el.children[clamped] as HTMLElement | undefined;
    if (child) {
      el.scrollTo({ left: child.offsetLeft - el.offsetLeft, behavior: "smooth" });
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
    try {
      setDownloading(true);
      const { renderAllDeckSlides } = await import("@/lib/renderDeckSlides");
      const { getStockLogo } = await import("@/lib/logos");
      const dark = !document.documentElement.classList.contains("dark");
      const slides = await renderAllDeckSlides({
        symbol: info.symbol,
        shortName: info.shortName,
        industry: info.industry,
        priceText: info.priceText,
        estPriceText: fmtEstimatedPrice(stock.market.current_price),
        mcapText: info.mcapText,
        hook: info.hook,
        periodLabel: info.periodLabel,
        isFinancial: info.isFinancial,
        logoUrl: getStockLogo(info.symbol) ?? null,
        dark,
        hookPts: info.hookPts,
        hookReturnText:
          info.hookReturnPct !== null ? fmtPct(info.hookReturnPct) : "—",
        hookPositive: info.hookPositive,
        yearsSpan: info.yearsSpan,
        metrics: info.metrics.map((m) => ({
          label: m.label,
          value: m.value,
          tone: m.tone,
        })),
        revenueSplit: info.revenueSplit,
        revPts: info.revPts,
        profitPts: info.profitPts,
        isGrowing: (info.revGrowth ?? 0) >= 0,
        isProfitable: (info.latestProfit ?? 0) > 0,
        latestRevText:
          info.latestRev !== null ? fmtCroreCompact(info.latestRev) : "—",
        latestProfitText:
          info.latestProfit !== null ? fmtCroreCompact(info.latestProfit) : "—",
        revGrowthText:
          info.revGrowth !== null
            ? `${info.revGrowth > 0 ? "+" : ""}${info.revGrowth.toFixed(1)}% YoY`
            : `${info.firstYear ?? ""}–${info.lastYear ?? ""}`,
        profitSubText: info.hasDividends
          ? `Div yield ${info.divYield !== null ? `${info.divYield.toFixed(2)}%` : "active"}`
          : "Net earnings",
        phaseNum: info.phaseNum,
        phaseName: info.phaseInfo.name,
        phaseSummary: info.phaseInfo.summary,
        equityPct: info.equityPct,
        debtPct: info.debtPct,
        equityText: fmtCroreCompact(info.equity),
        debtText: fmtCroreCompact(info.debt),
        deRatioText: info.deRatio !== null ? info.deRatio.toFixed(2) : null,
        ownership: info.ownership,
        valMetricName: info.priceTag.metricName,
        valMultipleText: info.priceTag.multipleText,
        valMedianText: info.priceTag.medianText,
        valLabel: info.priceTag.label,
        valPct: info.valPct,
        low52: info.low52,
        high52: info.high52,
      });

      for (let i = 0; i < slides.length; i++) {
        const s = slides[i];
        const url = URL.createObjectURL(s.blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = s.filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        if (i < slides.length - 1) {
          await new Promise((r) => setTimeout(r, 180));
        }
      }

      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 2600);
    } finally {
      setDownloading(false);
    }
  };

  const cardShell =
    "hero-theme-invert snap-center snap-always shrink-0 w-[86vw] max-w-[368px] sm:w-[360px] flex aspect-[4/5] flex-col justify-between overflow-hidden rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4 sm:p-6 text-[var(--text-primary)] shadow-[0_10px_28px_-10px_rgba(0,0,0,0.16)] dark:shadow-[0_16px_40px_-12px_rgba(0,0,0,0.55)]";

  const StepperHeader = ({ slideIdx }: { slideIdx: number }) => (
    <div className="flex shrink-0 items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2 overflow-hidden">
        <CompanyLogo
          symbol={info.symbol}
          companyName={stock.meta.company_name}
          website={stock.meta.website}
          size="sm"
          className="h-5 w-5 shrink-0"
        />
        <div className="flex items-center gap-1 overflow-hidden">
          {STEP_LABELS.slice(1, 6).map((label, i) => {
            const targetIdx = i + 1;
            const active = slideIdx === targetIdx;
            return (
              <span
                key={label}
                className={`rounded-full px-2 py-0.5 text-[9px] font-semibold leading-none whitespace-nowrap transition-colors ${
                  active
                    ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                {label}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );

  const CardFooter = () => (
    <div className="flex shrink-0 items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 text-[9.5px]">
      <span className="font-display text-[13px] font-semibold tracking-[-0.055em] leading-none text-[var(--text-primary)] select-none">
        scripr.in
      </span>
      <span className="font-mono text-[var(--text-muted)]">
        {info.symbol} · {info.periodLabel}
      </span>
    </div>
  );

  const topSegs = info.revenueSplit?.segments.filter((s) => s.key !== "profit") ?? [];
  const profitSeg = info.revenueSplit?.segments.find((s) => s.key === "profit") ?? null;

  const hookLine = buildLinePath(info.hookPts, 320, 128, 14);
  const hookArea = buildAreaPath(info.hookPts, 320, 128, 14);
  const hookStroke = info.hookPositive ? "var(--signal-bull)" : "var(--signal-bear)";

  const revLine = buildLinePath(info.revPts, 140, 52, 8);
  const revArea = buildAreaPath(info.revPts, 140, 52, 8);
  const profitLine = buildLinePath(info.profitPts, 140, 52, 8);
  const profitArea = buildAreaPath(info.profitPts, 140, 52, 8);

  const isGrowing = (info.revGrowth ?? 0) >= 0;
  const isProfitable = (info.latestProfit ?? 0) > 0;

  return (
    <section className="mt-12 sm:mt-16 border-t-[6px] border-[var(--border-subtle)] pt-8 sm:pt-10 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-[30px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Snapshot Slides
          </h2>
          <p className="mt-1 text-xs sm:text-[13px] text-[var(--text-muted)]">
            A visual summary of the business, numbers, and valuation.
          </p>
        </div>

        <div className="hidden sm:flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollToSlide(activeIdx - 1)}
            disabled={activeIdx === 0}
            aria-label="Previous slide"
            className="pressable rounded-[4px] border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollToSlide(activeIdx + 1)}
            disabled={activeIdx === STEP_LABELS.length - 1}
            aria-label="Next slide"
            className="pressable rounded-[4px] border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Horizontal 7-slide carousel (clean 1-card-at-a-time mandatory snap, never stops halfway) */}
      <div
        ref={scrollerRef}
        onScroll={onScroll}
        className="-mx-3 sm:-mx-6 -my-3 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain scroll-px-4 px-4 sm:px-6 py-6 scrollbar-none"
      >
        {/* SLIDE 1: THE HOOK */}
        <article className={cardShell}>
          <div className="flex items-center justify-between">
            <span className="font-display text-[15px] font-semibold tracking-[-0.055em] leading-none text-[var(--text-primary)] select-none">
              scripr.in
            </span>
          </div>

          <div className="flex flex-col items-center text-center">
            <CompanyLogo
              symbol={info.symbol}
              companyName={stock.meta.company_name}
              website={stock.meta.website}
              size="lg"
              className="h-12 w-12"
            />
            <h3 className="mt-3.5 max-w-[310px] text-balance font-display text-[21px] sm:text-[23px] font-bold leading-[1.28] tracking-[-0.03em] text-[var(--text-primary)]">
              Is {info.shortName} cheap or expensive at{" "}
              <span className="inline-block whitespace-nowrap rounded-[6px] bg-[var(--accent)] px-2 py-[1px] font-bold leading-[1.12] text-[var(--accent-contrast)] tabular-nums">
                {fmtEstimatedPrice(stock.market.current_price)}
              </span>
              ?
            </h3>
          </div>

          <div className="space-y-1.5">
            {hookLine && (() => {
              const hMin = Math.min(...info.hookPts);
              const hMax = Math.max(...info.hookPts);
              const hMid = (hMin + hMax) / 2;
              return (
                <div className="relative">
                  <svg
                    viewBox="0 0 320 112"
                    className="h-24 w-full"
                    aria-hidden="true"
                  >
                    {[
                      { y: 14, val: hMax },
                      { y: 56, val: hMid },
                      { y: 98, val: hMin },
                    ].map((tick) => (
                      <g key={tick.y}>
                        <line
                          x1="44"
                          y1={tick.y}
                          x2="318"
                          y2={tick.y}
                          stroke="var(--border-subtle)"
                          strokeWidth="1"
                          strokeDasharray="3 3"
                        />
                        <text
                          x="0"
                          y={tick.y + 3}
                          fill="var(--text-muted)"
                          fontSize="9"
                          fontFamily="ui-monospace, monospace"
                        >
                          {fmtEstimatedPrice(tick.val)}
                        </text>
                      </g>
                    ))}
                    <g transform="translate(46, 0) scale(0.84, 0.875)">
                      <path
                        d={hookLine}
                        fill="none"
                        stroke={hookStroke}
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>
                    {(() => {
                      const raw = getLastPoint(info.hookPts, 320, 128, 14);
                      if (!raw) return null;
                      const dotX = 46 + raw.x * 0.84;
                      const dotY = raw.y * 0.875;
                      return (
                        <circle
                          cx={dotX}
                          cy={dotY}
                          r="4"
                          fill={hookStroke}
                        />
                      );
                    })()}
                  </svg>
                </div>
              );
            })()}
            <div className="flex items-center justify-between pt-0.5">
              <p className="font-mono text-[10.5px] text-[var(--text-muted)]">
                <span
                  className={
                    info.hookPositive
                      ? "font-bold text-[var(--signal-bull)]"
                      : "font-bold text-[var(--signal-bear)]"
                  }
                >
                  {info.hookReturnPct !== null ? fmtPct(info.hookReturnPct) : "—"}
                </span>{" "}
                over {info.yearsSpan}Y
              </p>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[var(--text-muted)] opacity-75">
                Swipe <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>
        </article>

        {/* SLIDE 2: BUSINESS OVERVIEW */}
        <article className={cardShell}>
          <StepperHeader slideIdx={1} />

          <div className="my-2 flex min-h-0 flex-1 flex-col justify-center gap-2 sm:gap-2.5 overflow-hidden">
            <h3 className="shrink-0 font-display text-[22px] sm:text-[26px] font-bold tracking-[-0.03em] text-[var(--text-primary)] leading-none">
              Overview
            </h3>

            <div className="shrink-0 overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 sm:p-3.5">
              <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                What does {info.shortName} do?
              </p>
              <p className="mt-1 text-[11px] sm:text-[11.5px] leading-[1.45] text-[var(--text-secondary)] line-clamp-2 sm:line-clamp-3">
                {info.hook}
              </p>
            </div>

            <div className="grid shrink-0 grid-cols-2 gap-2 sm:gap-2.5">
              {info.metrics.map((m) => (
                <div
                  key={m.label}
                  className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 sm:px-3.5 sm:py-2.5"
                >
                  <p className="font-mono text-[8px] sm:text-[8.5px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    {m.label}
                  </p>
                  <p
                    className={`mt-1 font-mono text-[13.5px] sm:text-[15px] font-bold tabular-nums leading-none ${
                      m.tone === "bull"
                        ? "text-[var(--signal-bull)]"
                        : m.tone === "bear"
                          ? "text-[var(--signal-bear)]"
                          : "text-[var(--text-primary)]"
                    }`}
                  >
                    {m.value}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <CardFooter />
        </article>

        {/* SLIDE 3: WHERE REVENUE GOES? */}
        <article className={cardShell}>
          <StepperHeader slideIdx={2} />

          <div className="space-y-3">
            <div>
              <h3 className="font-display text-[24px] font-bold tracking-[-0.03em] text-[var(--text-primary)] leading-tight">
                Where revenue goes?
              </h3>
              <p className="mt-0.5 text-[10.5px] text-[var(--text-muted)]">
                Total Revenue Split ({info.periodLabel})
              </p>
            </div>

            {info.revenueSplit ? (
              <div className="flex items-stretch gap-3.5">
                <div className="flex w-24 shrink-0 flex-col gap-1.5">
                  {topSegs.length > 0 && (
                    <div
                      style={{
                        borderBottomLeftRadius: 0,
                        borderBottomRightRadius: 0,
                      }}
                      className="flex min-h-[168px] flex-1 flex-col gap-[2px] overflow-hidden rounded-[4px]"
                    >
                      {topSegs.map((seg) => (
                        <div
                          key={seg.key}
                          style={{
                            flexGrow: seg.flexGrow,
                            flexBasis: 0,
                            backgroundColor: seg.color,
                          }}
                          className="flex min-h-[21px] items-center justify-center px-1"
                        >
                          <span
                            className={`font-display text-[10.5px] font-bold tabular-nums ${seg.textClass}`}
                          >
                            {seg.pct.toFixed(1)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {profitSeg && (
                    <div
                      style={{
                        backgroundColor: profitSeg.color,
                        borderTopLeftRadius: 0,
                        borderTopRightRadius: 0,
                      }}
                      className="flex min-h-[46px] flex-col items-center justify-center rounded-[4px] border border-[var(--text-primary)] px-1 py-1"
                    >
                      <span
                        className={`font-display text-[12px] font-bold leading-none tabular-nums ${profitSeg.textClass}`}
                      >
                        {profitSeg.pct.toFixed(1)}%
                      </span>
                      <span
                        className={`mt-0.5 text-[9px] font-bold leading-none ${profitSeg.textClass}`}
                      >
                        Remains
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
                  {info.revenueSplit.segments.map((seg) => (
                    <div key={seg.key} className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="truncate text-[11px] font-medium text-[var(--text-secondary)]">
                        {seg.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">Data not provided</p>
            )}
          </div>

          <CardFooter />
        </article>

        {/* SLIDE 4: REDESIGNED GROWTH & LIFECYCLE PHASE */}
        <article className={cardShell}>
          <StepperHeader slideIdx={3} />

          <div className="space-y-2">
            {/* Two compact binary proof cards: Growing? & Profitable? */}
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[8px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    Growing?
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-[1px] font-mono text-[8px] font-bold uppercase ${
                      isGrowing
                        ? "bg-[var(--signal-bull)]/18 text-[var(--signal-bull)]"
                        : "bg-[var(--signal-bear)]/18 text-[var(--signal-bear)]"
                    }`}
                  >
                    {isGrowing ? "Yes" : "No"}
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[13.5px] font-bold tabular-nums text-[var(--text-primary)] leading-none">
                  {info.latestRev !== null ? fmtCroreCompact(info.latestRev) : "—"}
                </p>
                {revLine && (
                  <svg viewBox="0 0 146 52" className="mt-1 h-7 w-full overflow-visible" aria-hidden="true">
                    <path
                      d={revLine}
                      fill="none"
                      stroke={isGrowing ? "var(--signal-bull)" : "var(--signal-bear)"}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {(() => {
                      const end = getLastPoint(info.revPts, 140, 52, 8);
                      if (!end) return null;
                      return (
                        <circle
                          cx={end.x}
                          cy={end.y}
                          r="3.5"
                          fill={isGrowing ? "var(--signal-bull)" : "var(--signal-bear)"}
                        />
                      );
                    })()}
                  </svg>
                )}
                <p className="font-mono text-[8px] text-[var(--text-muted)] leading-none">
                  {info.revGrowth !== null
                    ? `${info.revGrowth > 0 ? "+" : ""}${info.revGrowth.toFixed(1)}% YoY`
                    : `${info.firstYear ?? ""}–${info.lastYear ?? ""}`}
                </p>
              </div>

              <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[8px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    Profitable?
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-[1px] font-mono text-[8px] font-bold uppercase ${
                      isProfitable
                        ? "bg-[var(--signal-bull)]/18 text-[var(--signal-bull)]"
                        : "bg-[var(--signal-bear)]/18 text-[var(--signal-bear)]"
                    }`}
                  >
                    {isProfitable ? "Yes" : "No"}
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[13.5px] font-bold tabular-nums text-[var(--text-primary)] leading-none">
                  {info.latestProfit !== null ? fmtCroreCompact(info.latestProfit) : "—"}
                </p>
                {profitLine && (
                  <svg viewBox="0 0 146 52" className="mt-1 h-7 w-full overflow-visible" aria-hidden="true">
                    <path
                      d={profitLine}
                      fill="none"
                      stroke={isProfitable ? "var(--signal-bull)" : "var(--signal-bear)"}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {(() => {
                      const end = getLastPoint(info.profitPts, 140, 52, 8);
                      if (!end) return null;
                      return (
                        <circle
                          cx={end.x}
                          cy={end.y}
                          r="3.5"
                          fill={isProfitable ? "var(--signal-bull)" : "var(--signal-bear)"}
                        />
                      );
                    })()}
                  </svg>
                )}
                <p className="font-mono text-[8px] text-[var(--text-muted)] leading-none">
                  {info.hasDividends
                    ? `Div yield ${info.divYield !== null ? `${info.divYield.toFixed(2)}%` : "active"}`
                    : "Net earnings"}
                </p>
              </div>
            </div>

            {/* Quick Verdict Pills: Dividend & vs Nifty */}
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center justify-between rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5">
                <span className="text-[9.5px] font-medium text-[var(--text-muted)]">
                  Dividend
                </span>
                <span
                  className={`font-mono text-[9.5px] font-bold ${
                    info.hasDividends
                      ? "text-[var(--signal-bull)]"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {info.hasDividends
                    ? info.divYield !== null
                      ? `${info.divYield.toFixed(1)}%`
                      : "Yes"
                    : "None"}
                </span>
              </div>
              {(() => {
                const rs = stock.stage_analysis.weinstein?.rs_6m_vs_nifty_pct ?? null;
                const beat = rs !== null && rs >= 0;
                return (
                  <div className="flex items-center justify-between rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5">
                    <span className="text-[9.5px] font-medium text-[var(--text-muted)]">
                      vs Nifty 6M
                    </span>
                    <span
                      className={`font-mono text-[9.5px] font-bold tabular-nums ${
                        rs === null
                          ? "text-[var(--text-muted)]"
                          : beat
                            ? "text-[var(--signal-bull)]"
                            : "text-[var(--signal-bear)]"
                      }`}
                    >
                      {rs !== null ? fmtPct(rs) : "—"}
                    </span>
                  </div>
                );
              })()}
            </div>

            {/* Clean Editorial 5-Phase Connected Rail */}
            <div className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Lifecycle Phase
                </p>
                <span className="rounded-full bg-[var(--accent)] px-2 py-[1px] font-mono text-[8.5px] font-bold text-[var(--accent-contrast)]">
                  Phase {info.phaseNum} of 5
                </span>
              </div>

              <div>
                <h4 className="font-display text-[17px] font-bold tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
                  {info.phaseInfo.name}
                </h4>
                <p className="mt-0.5 text-[10px] leading-snug text-[var(--text-secondary)]">
                  {info.phaseInfo.summary}
                </p>
              </div>

              {/* 5-step connected progress rail (zero overlapping text) */}
              <div className="relative pt-1">
                <div className="grid grid-cols-5 gap-1">
                  {PHASE_META.map((ps) => {
                    const active = ps.num === info.phaseNum;
                    const done = ps.num < info.phaseNum;
                    return (
                      <div key={ps.num} className="flex flex-col items-center text-center">
                        <div className="flex h-2 w-full items-center">
                          <div
                            className={`h-[3px] w-full rounded-full ${
                              active
                                ? "bg-[var(--accent)]"
                                : done
                                  ? "bg-[var(--text-primary)]/45"
                                  : "bg-[var(--border-strong)]"
                            }`}
                          />
                        </div>
                        <span
                          className={`mt-2 flex h-6 w-6 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                            active
                              ? "bg-[var(--accent)] text-[var(--accent-contrast)] ring-2 ring-[var(--border-strong)]"
                              : done
                                ? "bg-[var(--text-primary)]/15 text-[var(--text-primary)]"
                                : "border border-[var(--border-strong)] text-[var(--text-muted)]"
                          }`}
                        >
                          {ps.num}
                        </span>
                        <span
                          className={`mt-1 text-[8px] leading-tight whitespace-nowrap ${
                            active
                              ? "font-bold text-[var(--text-primary)]"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          {ps.num === 2
                            ? "Growth"
                            : ps.num === 3
                              ? "Leverage"
                              : ps.num === 4
                                ? "Return"
                                : ps.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <CardFooter />
        </article>

        {/* SLIDE 5: SAFETY & OWNERSHIP */}
        <article className={cardShell}>
          <StepperHeader slideIdx={4} />

          <div className="space-y-6">
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between">
                <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Debt to Equity
                </h3>
                {info.deRatio !== null && (
                  <span className="font-mono text-xs font-bold text-[var(--text-secondary)]">
                    D/E {info.deRatio.toFixed(2)}
                  </span>
                )}
              </div>
              {info.equityPct !== null && info.debtPct !== null ? (
                <>
                  <div className="flex h-10 w-full gap-[2px] overflow-hidden rounded-[6px]">
                    <div
                      style={{
                        width: `${info.equityPct}%`,
                        backgroundColor: "var(--bar-q-profit)",
                      }}
                      className="flex items-center justify-center"
                    >
                      {info.equityPct >= 18 && (
                        <span className="font-display text-sm font-bold text-[#0c0c0e] tabular-nums">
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
                        <span className="font-display text-sm font-bold text-white tabular-nums">
                          {info.debtPct.toFixed(0)}%
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between font-mono text-[10.5px] text-[var(--text-muted)]">
                    <span>Equity ({fmtCroreCompact(info.equity)})</span>
                    <span>Debt ({fmtCroreCompact(info.debt)})</span>
                  </div>
                  {info.isFinancial && (
                    <p className="text-[10.5px] text-[var(--text-muted)]">
                      Higher debt is normal for banks &amp; lenders.
                    </p>
                  )}
                </>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">Data not provided</p>
              )}
            </div>

            <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-5">
              <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                Who owns it?
              </h3>
              {info.ownership.length > 0 ? (
                <>
                  <div className="flex h-5 w-full gap-[2px] overflow-hidden rounded-[6px]">
                    {info.ownership.map((o) => (
                      <div
                        key={o.label}
                        style={{ width: `${o.pct}%`, backgroundColor: o.color }}
                        className="h-full"
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-1">
                    {info.ownership.map((o) => (
                      <div
                        key={o.label}
                        className="flex items-center justify-between text-[11.5px]"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                          <span
                            className="h-2 w-2 rounded-[2px]"
                            style={{ backgroundColor: o.color }}
                          />
                          {o.label}
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                          {o.pct.toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">Data not provided</p>
              )}
            </div>
          </div>

          <CardFooter />
        </article>

        {/* SLIDE 6: VALUATION & PRICE GAUGE */}
        <article className={cardShell}>
          <StepperHeader slideIdx={5} />

          <div className="space-y-5">
            <div>
              <h3 className="font-display text-[26px] font-bold tracking-[-0.03em] text-[var(--text-primary)] leading-none">
                Valuation
              </h3>
              <p className="mt-1.5 text-[11.5px] text-[var(--text-muted)]">
                Current {info.priceTag.metricName}:{" "}
                <span className="font-mono font-bold text-[var(--text-primary)]">
                  {info.priceTag.multipleText}
                </span>{" "}
                vs median{" "}
                <span className="font-mono text-[var(--text-secondary)]">
                  {info.priceTag.medianText}
                </span>
              </p>
            </div>

            <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold text-[var(--text-secondary)]">
                  Now {info.priceText}
                </span>
                <span className="rounded-full bg-[var(--accent)] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[var(--accent-contrast)]">
                  {info.priceTag.label}
                </span>
              </div>

              <div className="relative pt-2">
                <div className="grid h-4 w-full grid-cols-4 overflow-hidden rounded-[6px]">
                  <div className="bg-[#52c97a]" />
                  <div className="bg-[#a3e635]" />
                  <div className="bg-[#eab308]" />
                  <div className="bg-[#ef4444]" />
                </div>
                <span
                  style={{ left: `${info.valPct}%` }}
                  className="absolute top-0 h-6 w-[3px] -translate-x-1/2 rounded-full bg-[var(--text-primary)] shadow-[0_0_8px_rgba(0,0,0,0.45)]"
                />
              </div>

              <div className="grid grid-cols-4 text-center font-mono text-[8.5px] text-[var(--text-muted)]">
                <span>Cheap</span>
                <span>Fair</span>
                <span>Rich</span>
                <span>Pricey</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 font-mono">
              <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-3">
                <p className="text-[9px] uppercase text-[var(--text-muted)]">
                  52W Low
                </p>
                <p className="mt-1 text-sm font-bold text-[var(--text-primary)] tabular-nums">
                  {info.low52}
                </p>
              </div>
              <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-3">
                <p className="text-[9px] uppercase text-[var(--text-muted)]">
                  52W High
                </p>
                <p className="mt-1 text-sm font-bold text-[var(--text-primary)] tabular-nums">
                  {info.high52}
                </p>
              </div>
            </div>
          </div>

          <CardFooter />
        </article>

        {/* SLIDE 7: THE CTA (Inverted Gallery Contrast) */}
        <article className="hero-theme-invert snap-center snap-always shrink-0 w-[86vw] max-w-[368px] sm:w-[360px] flex aspect-[4/5] flex-col justify-between overflow-hidden rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-5 sm:p-6 text-[var(--text-primary)] shadow-[0_10px_28px_-10px_rgba(0,0,0,0.16)] dark:shadow-[0_16px_40px_-12px_rgba(0,0,0,0.55)]">
          <div className="flex shrink-0 items-center">
            <span className="font-display text-[20px] font-semibold tracking-[-0.055em] leading-none text-[var(--text-primary)] select-none">
              scripr.in
            </span>
          </div>

          <div className="space-y-5">
            <h3 className="font-display text-[34px] sm:text-[36px] font-bold leading-[1.03] tracking-[-0.035em] text-[var(--text-primary)]">
              Read any stock
              <br />
              <span className="text-[var(--text-muted)]">in 60 seconds.</span>
              <br />
              Free.
            </h3>

            <Link
              href="/search?index=NIFTY500"
              className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 font-display text-[13.5px] font-bold text-[var(--accent-contrast)] transition-opacity hover:opacity-90"
            >
              <span>Visit scripr.in</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="shrink-0 space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
            <p className="font-mono text-[10px] font-semibold text-[var(--text-secondary)]">
              Bookmark it for your next stock check.
            </p>
            <p className="text-[9px] leading-snug text-[var(--text-muted)]">
              Personal study notes only · Not SEBI-registered investment advice.
            </p>
          </div>
        </article>
      </div>

      {/* Dot indicators + centered primary Download All CTA */}
      <div className="flex flex-col items-center gap-4 pt-1">
        <div className="flex items-center justify-center gap-2">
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
              ? "Preparing PNGs..."
              : downloaded
                ? "Saved all slides"
                : "Download all slides"}
          </span>
        </button>
      </div>
    </section>
  );
}
