"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Layers,
  User,
} from "lucide-react";
import {
  SaveRibbonIcon,
  requestSignUp,
  useAuth,
  useWatchlist,
} from "@/components/AddToListRibbon";
import { CompanyLogo } from "@/components/CompanyLogo";
import { ObsidianVeinBg, getObsidianVariant } from "@/components/ObsidianVeinBg";
import { IndiaFootprintMap } from "@/components/IndiaFootprintMap";
import { OnePagerSnapshot } from "@/components/OnePagerSnapshot";
import { RevenueHundredBar } from "@/components/RevenueHundredBar";
import { StoryPriceChart } from "@/components/StoryPriceChart";
import { PriceTagGauge } from "@/components/PriceTagGauge";
import {
  fmtCroreCompact,
  fmtPct,
  fmtPrice,
  fmtYearLabel,
} from "@/lib/format";
import {
  extractCompanyOverview,
  getPriceTagVerdict,
  getSectorArt,
  getStockHook,
  getTrendMood,
  shortCompanyName,
} from "@/lib/story";
import type { IndexStockSummary, StockDetail } from "@/lib/types";
import type { PeerAverages } from "@/lib/data";
import type { StockFootprint } from "@/data/stockFootprints";

type ChapterId = "story" | "ratio" | "price" | "balance" | "deep-dive";

const CHAPTERS: { id: Exclude<ChapterId, "deep-dive">; label: string }[] = [
  { id: "story", label: "Story" },
  { id: "ratio", label: "Numbers" },
  { id: "price", label: "Price" },
  { id: "balance", label: "Balance" },
];

const TONE_COLOR: Record<"bull" | "info" | "warn" | "bear", string> = {
  bull: "text-[var(--signal-bull)]",
  info: "text-[var(--signal-info)]",
  warn: "text-[var(--signal-warn)]",
  bear: "text-[var(--signal-bear)]",
};

function fmtCompactCroreAxis(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 100000) return `${(val / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${Math.round(val / 1000)}k`;
  return String(Math.round(val));
}

export function StoryDossierClient({
  stock,
  peers,
  peerAverages,
  footprint,
}: {
  stock: StockDetail;
  peers: IndexStockSummary[];
  peerAverages?: PeerAverages;
  footprint: StockFootprint | null;
}) {
  const [activeChapter, setActiveChapter] = useState<ChapterId>("story");
  const { user } = useAuth();
  const { symbols: watchlist, toggle: toggleWatchlist } = useWatchlist();

  const sym = stock.meta.symbol;
  const isSaved = Boolean(user) && watchlist.includes(sym.toUpperCase());
  const prevSymRef = useRef<string | null>(null);

  useEffect(() => {
    if (prevSymRef.current !== null && prevSymRef.current !== sym) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    }
    prevSymRef.current = sym;
  }, [sym]);

  useEffect(() => {
    const targets: { id: ChapterId; elId: string }[] = [
      { id: "story", elId: "story" },
      { id: "ratio", elId: "numbers-start" },
      { id: "price", elId: "price" },
      { id: "balance", elId: "balance" },
      { id: "deep-dive", elId: "deep-dive" },
    ];

    let rafId = 0;
    let lastChapter: ChapterId = "story";

    const updateChapter = () => {
      rafId = 0;
      const threshold = window.innerHeight * 0.5;
      let current: ChapterId = "story";
      for (const t of targets) {
        const el = document.getElementById(t.elId);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= threshold) {
          current = t.id;
        }
      }
      if (current !== lastChapter) {
        lastChapter = current;
        setActiveChapter(current);
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateChapter);
      }
    };

    updateChapter();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const shortName = useMemo(
    () => shortCompanyName(stock.meta.company_name),
    [stock.meta.company_name]
  );
  const artUrl = useMemo(() => getSectorArt(stock.meta.nse_industry), [stock.meta.nse_industry]);
  const hook = useMemo(() => getStockHook(stock), [stock]);
  const overview = useMemo(
    () => extractCompanyOverview(stock.meta.business_summary),
    [stock.meta.business_summary]
  );
  const priceTag = useMemo(() => getPriceTagVerdict(stock), [stock]);
  const trendMood = useMemo(
    () => getTrendMood(stock.stage_analysis.weinstein),
    [stock.stage_analysis.weinstein]
  );
  const dividendBars = useMemo(
    () => (stock.dividends?.annual_dps ?? []).slice(-6),
    [stock.dividends?.annual_dps]
  );

  const annualBars = useMemo(() => {
    const rows = stock.financials.annual_income_cr
      .filter((r) => r.revenue !== null || r.net_income !== null)
      .slice(-5);
    return rows.map((r, idx) => {
      const revenue = r.revenue !== null ? Math.round(r.revenue) : 0;
      const profit = r.net_income !== null ? Math.round(r.net_income) : 0;
      const prevRev = idx > 0 && rows[idx - 1].revenue !== null ? Math.round(rows[idx - 1].revenue as number) : null;
      const prevProf = idx > 0 && rows[idx - 1].net_income !== null ? Math.round(rows[idx - 1].net_income as number) : null;
      return {
        year: fmtYearLabel(r.period),
        revenue,
        profit,
        revDrop: prevRev !== null && revenue < prevRev,
        profDrop: profit < 0 || (prevProf !== null && profit < prevProf),
      };
    });
  }, [stock.financials.annual_income_cr]);

  const officers = (stock.officers ?? []).slice(0, 4);
  const { recentQuarters, qSalesGrowthPct, qProfitGrowthPct, qGrowthLabel } = useMemo(() => {
    const allQ = (stock.financials.quarterly_income_cr ?? []).filter(
      (q) => q.revenue !== null || q.net_income !== null
    );
    const sliced = allQ.slice(-3);
    const bars = sliced.map((q, idx) => {
      const d = new Date(`${q.period}T00:00:00`);
      const label = Number.isNaN(d.getTime())
        ? q.period.slice(0, 7)
        : d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
      const revenue = q.revenue !== null ? Math.round(q.revenue) : 0;
      const profit = q.net_income !== null ? Math.round(q.net_income) : 0;
      const prevRev = idx > 0 && sliced[idx - 1].revenue !== null ? Math.round(sliced[idx - 1].revenue as number) : null;
      const prevProf = idx > 0 && sliced[idx - 1].net_income !== null ? Math.round(sliced[idx - 1].net_income as number) : null;
      return {
        period: label,
        revenue,
        profit,
        revDrop: prevRev !== null && revenue < prevRev,
        profDrop: profit < 0 || (prevProf !== null && profit < prevProf),
      };
    });

    const latest = allQ.length >= 1 ? allQ[allQ.length - 1] : null;
    const prevQ = allQ.length >= 2 ? allQ[allQ.length - 2] : null;
    const growthTag = "QoQ";

    const calcPct = (curr: number | null | undefined, prev: number | null | undefined) => {
      if (curr == null || prev == null || prev === 0) return null;
      return Math.round(((curr - prev) / Math.abs(prev)) * 1000) / 10;
    };

    return {
      recentQuarters: bars,
      qSalesGrowthPct: calcPct(latest?.revenue, prevQ?.revenue),
      qProfitGrowthPct: calcPct(latest?.net_income, prevQ?.net_income),
      qGrowthLabel: growthTag,
    };
  }, [stock.financials.quarterly_income_cr]);

  return (
    <div key={sym} className="mx-auto max-w-5xl overflow-x-clip px-3 sm:px-6 pb-28 pt-3 sm:pt-20">
      {/* Obsidian Gallery Hero — inverted contrast (white porcelain in dark mode, black obsidian in light mode) */}
      <section className="hero-theme-invert dossier-enter-hero relative overflow-hidden rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
        {/* UPPER BAND: Dual-theme Obsidian & Gold kintsugi hero */}
        <div className="relative overflow-hidden p-4 pb-5 sm:p-10 sm:pb-8 lg:p-12 lg:pb-10">
          <ObsidianVeinBg variant={getObsidianVariant(sym)} />

          <div className="relative z-10 flex flex-col gap-5 sm:gap-8">
            {/* Connective Tissue Breadcrumb (desktop only — Home button removed on mobile & PC) */}
            <div className="hidden sm:flex flex-nowrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="truncate max-w-[180px] text-xs text-[var(--text-muted)]">
                  {stock.meta.nse_industry}
                </span>
                <span className="text-[var(--text-muted)] text-xs">/</span>
                <span className="font-mono text-xs text-[var(--text-primary)]">
                  {sym}
                </span>
              </div>
            </div>

            {/* Identity (Logo + Name + Ticker) */}
            <div className="flex min-w-0 items-center gap-3 sm:gap-4">
              <CompanyLogo
                symbol={sym}
                companyName={stock.meta.company_name}
                website={stock.meta.website}
                size="lg"
                priority
                className="shrink-0 sm:h-16 sm:w-16"
              />
              <div className="min-w-0">
                <h1 className="font-display hero-tight text-[24px] sm:text-5xl lg:text-[4rem] font-semibold text-[var(--text-primary)] leading-[1.02] break-words">
                  {shortName}
                </h1>
                <p className="mt-1 font-mono text-[11px] sm:text-xs text-[var(--text-secondary)]">
                  {sym}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Floating Chapter Jump Pill — click-through row (pointer-events only on pill fill) */}
      <nav
        aria-label="Story chapters"
        className="dossier-enter-pill pointer-events-none sticky top-[56px] md:top-[58px] lg:top-[14px] z-40 md:z-50 mt-7 flex justify-center"
      >
        <div className="pointer-events-auto inline-flex max-w-full items-center gap-0.5 sm:gap-1 rounded-[4px] border border-white/14 bg-[#101012]/96 px-1 py-1 sm:px-2 sm:py-1.5 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.95)] backdrop-blur-xl">
          {CHAPTERS.map((ch) => {
            const isActive = activeChapter === ch.id;
            return (
              <a
                key={ch.id}
                href={ch.id === "ratio" ? "#numbers-start" : `#${ch.id}`}
                onClick={() => setActiveChapter(ch.id)}
                className={`pressable shrink-0 rounded-[4px] px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-[11px] sm:text-xs font-medium whitespace-nowrap ${
                  isActive
                    ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {ch.label}
              </a>
            );
          })}
          <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-[var(--border-strong)] shrink-0" />
          <button
            type="button"
            onClick={() => {
              if (!user) {
                requestSignUp(sym);
                return;
              }
              toggleWatchlist(sym);
            }}
            aria-pressed={isSaved}
            aria-label={isSaved ? `Remove ${sym} from saved` : `Save ${sym}`}
            className={`pressable shrink-0 inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              isSaved
                ? "text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <SaveRibbonIcon
              filled={isSaved}
              className="h-[13px] w-[10px] shrink-0"
            />
            <span>{isSaved ? "Saved" : "Save"}</span>
          </button>
        </div>
      </nav>

      {/* SECTION: STORY */}
      <section id="story" className="dossier-enter-body scroll-mt-28 mt-10 sm:mt-14 space-y-6 sm:space-y-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-0 lg:items-start">
          {/* LEFT COLUMN: Summary + Ownership Donut tightly paired (zero dead vertical gap on PC) */}
          <div className="flex flex-col gap-6 lg:gap-7 lg:pr-8 lg:justify-start">
            <p className="font-reader text-[15.5px] sm:text-[16px] leading-[1.68] text-[var(--text-primary)]/90">
              {overview.paragraph}
              {stock.market.market_cap_cr !== null
                ? ` It currently carries a market cap of ${fmtCroreCompact(stock.market.market_cap_cr)}.`
                : ""}
            </p>

            {/* Company Ownership Donut Pie Chart — pure SSR SVG so it renders on frame 0 with zero pop-in */}
            <div className="border-t border-[var(--border-subtle)] pt-6 flex flex-col justify-center">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Who owns {shortName}?
                </p>
                {stock.ownership?.as_of && (
                  <span className="font-mono text-[10.5px] text-[var(--text-muted)]">
                    {stock.ownership.as_of}
                  </span>
                )}
              </div>

              {stock.ownership ? (() => {
                const own = stock.ownership;
                const segments = [
                  { key: "promoters", label: "Promoters", pct: own.promoters_pct, color: "var(--text-primary)" },
                  { key: "dii", label: "DIIs", pct: own.dii_pct, color: "var(--signal-info)" },
                  { key: "fii", label: "FIIs", pct: own.fii_pct, color: "var(--bar-q-profit)" },
                  { key: "govt", label: "Govt", pct: own.govt_pct, color: "#c89f54" },
                  { key: "public", label: "Public", pct: own.public_pct, color: "var(--text-muted)" },
                  { key: "others", label: "Others", pct: own.others_pct, color: "var(--border-strong)" },
                ].filter((s) => s.pct > 0);
                const total = segments.reduce((acc, s) => acc + s.pct, 0) || 100;
                const r = 68;
                const circ = 2 * Math.PI * r;
                const gap = segments.length > 1 ? 3 : 0;
                let accOffset = 0;

                return (
                  <div className="mt-5 flex flex-row items-center gap-4 sm:gap-8">
                    {/* Crisp pure-SVG donut (renders immediately on SSR — zero ResizeObserver flash) */}
                    <svg
                      viewBox="0 0 180 180"
                      role="img"
                      aria-label={`${shortName} ownership breakdown`}
                      className="h-[128px] w-[128px] sm:h-[164px] sm:w-[164px] lg:h-[188px] lg:w-[188px] shrink-0 -rotate-90 select-none"
                    >
                      {segments.map((seg) => {
                        const rawLen = (seg.pct / total) * circ;
                        const segLen = Math.max(0, rawLen - gap);
                        const dashOffset = -accOffset;
                        accOffset += rawLen;
                        return (
                          <circle
                            key={seg.key}
                            cx="90"
                            cy="90"
                            r={r}
                            fill="none"
                            stroke={seg.color}
                            strokeWidth="30"
                            strokeDasharray={`${segLen.toFixed(2)} ${circ.toFixed(2)}`}
                            strokeDashoffset={dashOffset.toFixed(2)}
                          />
                        );
                      })}
                    </svg>

                    {/* Clean percentage breakdown list (always on right) */}
                    <div className="min-w-0 flex-1 space-y-2 lg:space-y-3">
                      {segments.map((seg) => (
                        <div key={seg.key} className="flex items-center justify-between gap-2 text-[11.5px] sm:text-[13px] lg:text-[13.5px]">
                          <span className="inline-flex items-center gap-1.5 sm:gap-2 text-[var(--text-secondary)] truncate">
                            <span
                              className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-[2px] shrink-0"
                              style={{ backgroundColor: seg.color }}
                            />
                            {seg.label}
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)] shrink-0">
                            {seg.pct.toFixed(1)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })() : (
                <p className="mt-3 text-[13px] text-[var(--text-muted)]">
                  Data not provided
                </p>
              )}
            </div>

            {/* Debt to Equity Ratio Bar (below pie chart, above India map on mobile) */}
            {(() => {
              const latestBal =
                stock.financials.annual_balance_cr && stock.financials.annual_balance_cr.length > 0
                  ? stock.financials.annual_balance_cr[stock.financials.annual_balance_cr.length - 1]
                  : null;
              const rawDebt = stock.health.total_debt_cr ?? latestBal?.total_debt ?? null;
              const rawEquity = latestBal?.total_equity ?? null;
              const debt = Math.max(0, rawDebt ?? 0);
              const equity = Math.max(0, rawEquity ?? 0);
              const total = debt + equity;
              if ((rawDebt === null && rawEquity === null) || total <= 0) {
                return (
                  <div className="border-t border-[var(--border-subtle)] pt-6">
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      Debt to Equity
                    </p>
                    <p className="mt-3 text-[13px] text-[var(--text-muted)]">
                      Data not provided
                    </p>
                  </div>
                );
              }
              const debtPct = (debt / total) * 100;
              const equityPct = (equity / total) * 100;
              const deRatio = equity > 0 ? debt / equity : null;
              return (
                <div className="border-t border-[var(--border-subtle)] pt-6">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      Debt to Equity
                    </p>
                    {deRatio !== null && (
                      <span className="font-mono text-[11.5px] font-semibold tabular-nums text-[var(--text-secondary)]">
                        D/E {deRatio.toFixed(2)}
                      </span>
                    )}
                  </div>

                  {/* Labels row: Equity (left, green) vs Debt (right, red) */}
                  <div className="mt-3.5 flex items-baseline justify-between gap-3 font-mono text-[11.5px] sm:text-[12px] tabular-nums">
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <span className="h-2 w-2 rounded-[2px] shrink-0 self-center" style={{ backgroundColor: "var(--bar-q-profit)" }} />
                      <span className="text-[var(--text-secondary)]">Equity</span>
                      {equityPct < 14 && (
                        <span className="font-semibold text-[var(--text-primary)]">{equityPct.toFixed(0)}%</span>
                      )}
                      <span className="text-[var(--text-muted)] text-[10.5px] hidden sm:inline">
                        ({fmtCroreCompact(equity)})
                      </span>
                    </div>
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <span className="text-[var(--text-muted)] text-[10.5px] hidden sm:inline">
                        ({fmtCroreCompact(debt)})
                      </span>
                      {debtPct < 14 && (
                        <span className="font-semibold text-[var(--text-primary)]">{debtPct.toFixed(0)}%</span>
                      )}
                      <span className="text-[var(--text-secondary)]">Debt</span>
                      <span className="h-2 w-2 rounded-[2px] shrink-0 self-center" style={{ backgroundColor: "var(--signal-bear)" }} />
                    </div>
                  </div>

                  {/* Horizontal ratio bar */}
                  <div
                    role="img"
                    aria-label={`${shortName} equity ${equityPct.toFixed(0)}% versus debt ${debtPct.toFixed(0)}%`}
                    className={`mt-2 h-10 sm:h-12 w-full rounded-[4px] overflow-hidden flex bg-[var(--bg-surface)] ${
                      debtPct > 0 && equityPct > 0 ? "gap-[2px]" : ""
                    }`}
                  >
                    {equityPct > 0 && (
                      <div
                        className="h-full transition-all duration-300 flex items-center justify-center px-2 overflow-hidden"
                        style={{ width: `${equityPct}%`, backgroundColor: "var(--bar-q-profit)" }}
                      >
                        {equityPct >= 14 && (
                          <span className="font-display text-[15px] sm:text-[17px] font-semibold tracking-[-0.02em] tabular-nums text-[var(--accent-contrast)] leading-none whitespace-nowrap">
                            {equityPct.toFixed(0)}%
                          </span>
                        )}
                      </div>
                    )}
                    {debtPct > 0 && (
                      <div
                        className="h-full transition-all duration-300 flex items-center justify-center px-2 overflow-hidden"
                        style={{ width: `${debtPct}%`, backgroundColor: "var(--signal-bear)" }}
                      >
                        {debtPct >= 14 && (
                          <span className="font-display text-[15px] sm:text-[17px] font-semibold tracking-[-0.02em] tabular-nums text-[var(--accent-contrast)] leading-none whitespace-nowrap">
                            {debtPct.toFixed(0)}%
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Compact rupee amounts on mobile */}
                  <div className="mt-1.5 flex items-center justify-between font-mono text-[10.5px] text-[var(--text-muted)] tabular-nums sm:hidden">
                    <span>{fmtCroreCompact(equity)}</span>
                    <span>{fmtCroreCompact(debt)}</span>
                  </div>

                  {stock.meta.is_financial && (
                    <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                      Higher debt is normal for banks &amp; lenders.
                    </p>
                  )}
                </div>
              );
            })()}
          </div>

          {/* RIGHT COLUMN: India Footprint Map */}
          <div className="border-t border-[var(--border-subtle)] pt-5 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0 flex flex-col justify-center">
            <IndiaFootprintMap footprint={footprint} companyName={shortName} />
          </div>
        </div>

        {/* Full-width "Where ₹100 goes" horizontal revenue breakdown */}
        <RevenueHundredBar
          companyName={shortName}
          rows={stock.financials.annual_income_cr}
        />

      </section>


      {/* 3-Question Health Check + 5-Stage Lifecycle Phase */}
      <section className="mt-12 sm:mt-16 border-t-[6px] border-white/15 pt-8 sm:pt-10 space-y-6 sm:space-y-7">
        <header className="border-b border-white/25 pb-4">
          <h2 className="font-display text-3xl sm:text-[34px] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
            Summary
          </h2>
        </header>

        {/* 3-Question Health Check + 5-Stage Lifecycle Phase */}
        {(() => {
          const lc = stock.stage_analysis.lifecycle;
          const m = lc.metrics_used;
          const revVal = m.revenue_growth_yoy_pct ?? stock.health.revenue_growth_yoy_pct;
          const revGrowing = revVal !== null && revVal > 0;
          const profMargin = m.profit_margin_pct ?? stock.health.profit_margin_pct;
          const latestAnnualProf = annualBars.length > 0 ? annualBars[annualBars.length - 1].profit : null;
          const isProfitable =
            (profMargin !== null && profMargin > 0) || (latestAnnualProf !== null && latestAnnualProf > 0);
          const divYield = m.dividend_yield_pct ?? stock.market.dividend_yield_pct;
          const returningCap = divYield !== null && divYield > 0;

          const PHASE_META: { num: number; key: string; short: string; label: string; desc: string }[] = [
            { num: 1, key: "Startup", short: "Startup", label: "Early Builder", desc: "Still building its core business and scaling revenue." },
            { num: 2, key: "Hyper Growth", short: "Growth", label: "Fast Grower", desc: "Expanding revenue rapidly and reinvesting heavily." },
            { num: 3, key: "Operating Leverage", short: "Scaling", label: "Scaling Profit", desc: "Growing steadily while profits expand faster than costs." },
            { num: 4, key: "Capital Return", short: "Capital", label: "Capital Return", desc: "Mature, profitable business returning cash via dividends." },
            { num: 5, key: "Decline", short: "Decline", label: "Slowing Down", desc: "Revenue or margins are shrinking; needs closer scrutiny." },
          ];
          const activePhase =
            PHASE_META.find((p) => p.num === lc.phase_number) ??
            PHASE_META.find((p) => p.key === lc.stage) ??
            PHASE_META[2];

          const checks = [
            {
              q: "Is revenue growing?",
              yes: revGrowing,
              note: revVal !== null ? `${fmtPct(revVal, true, 1)} growth` : "Data not provided",
            },
            {
              q: "Is it profitable?",
              yes: isProfitable,
              note: profMargin !== null ? `${profMargin.toFixed(1)}% margin` : "Data not provided",
            },
            {
              q: "Is it returning capital?",
              yes: returningCap,
              note: divYield !== null && divYield > 0 ? `${divYield.toFixed(2)}% yield` : "No dividend",
            },
          ];

          return (
            <div className="space-y-5">
              {/* 3-Question strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {checks.map((c) => (
                  <div
                    key={c.q}
                    className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5"
                  >
                    <p className="font-display text-[13.5px] sm:text-[14px] font-medium tracking-[-0.01em] text-[var(--text-secondary)]">{c.q}</p>
                    <div className="mt-2 flex items-baseline justify-between gap-2">
                      <span
                        className={`font-display text-[24px] sm:text-[26px] font-semibold tracking-[-0.03em] leading-none ${
                          c.yes ? "text-[var(--signal-bull)]" : "text-[var(--text-muted)]"
                        }`}
                      >
                        {c.yes ? "Yes" : "No"}
                      </span>
                      <span className="font-mono text-[17px] sm:text-[18px] font-semibold tabular-nums text-[var(--text-primary)]">
                        {c.note}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* 5-Stage Business Lifecycle Phase Curve (soft matte contrast card) */}
              <div className="phase-card-soft rounded-[4px] border border-[var(--border-subtle)] p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-[21px] sm:text-[26px] font-semibold tracking-[-0.03em] text-[var(--text-primary)] leading-tight">
                      Phase {activePhase.num}: {activePhase.label}
                    </p>
                    <p className="mt-0.5 text-[12.5px] sm:text-[13px] text-[var(--text-secondary)]">
                      {activePhase.desc}
                    </p>
                  </div>
                  <div className="flex items-center gap-3.5 text-[11px] font-mono text-[var(--text-muted)] shrink-0">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[var(--signal-bull)]" />
                      Revenue
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[var(--signal-info)]" />
                      Profit
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#c89f54]" />
                      Payouts
                    </span>
                  </div>
                </div>

                <div className="mt-5">
                  <div className="grid grid-cols-5 text-center mb-2">
                    {PHASE_META.map((p) => {
                      const isActive = p.num === activePhase.num;
                      return (
                        <div key={p.num} className="flex flex-col items-center gap-1 px-0.5">
                          <span
                            className={`text-[10.5px] sm:text-[12px] tracking-[-0.01em] truncate max-w-full ${
                              isActive
                                ? "font-semibold text-[var(--text-primary)]"
                                : "text-[var(--text-muted)]"
                            }`}
                          >
                            {p.short}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {(() => {
                    const colX = (activePhase.num - 1) * 100;
                    const clipId = `phase-clip-${sym}-${activePhase.num}`;
                    const revPath = "M 8 88 C 70 84, 130 64, 200 42 C 270 22, 335 16, 400 16 C 436 16, 468 24, 492 36";
                    const profPath = "M 8 102 C 65 110, 125 104, 185 84 C 245 64, 320 38, 400 34 C 436 33, 468 42, 492 56";
                    const payPath = "M 300 66 C 335 61, 368 58, 400 58 C 436 58, 468 64, 492 74";
                    const markerX = colX + 50;
                    const markerY = [78, 55, 36, 18, 28][activePhase.num - 1] ?? 36;

                    return (
                      <svg
                        viewBox="0 0 500 116"
                        role="img"
                        aria-label={`${shortName} lifecycle curve: Phase ${activePhase.num} ${activePhase.label}`}
                        className="w-full h-auto block select-none"
                      >
                        <defs>
                          <clipPath id={clipId}>
                            <rect x={colX} y="0" width="100" height="116" />
                          </clipPath>
                        </defs>

                        {/* Soft active phase column highlight */}
                        <rect
                          x={colX}
                          y="0"
                          width="100"
                          height="116"
                          fill="var(--text-primary)"
                          fillOpacity="0.04"
                          rx="4"
                        />

                        {/* Whisper-quiet breakeven line */}
                        <line
                          x1="0"
                          y1="88"
                          x2="500"
                          y2="88"
                          stroke="var(--border-subtle)"
                          strokeWidth="1"
                          strokeDasharray="3 4"
                        />

                        {/* Soft muted full curves */}
                        <g opacity="0.22">
                          <path d={revPath} fill="none" stroke="var(--signal-bull)" strokeWidth="2.5" strokeLinecap="round" />
                          <path d={profPath} fill="none" stroke="var(--signal-info)" strokeWidth="2.5" strokeLinecap="round" />
                          <path d={payPath} fill="none" stroke="#c89f54" strokeWidth="2.5" strokeLinecap="round" />
                        </g>

                        {/* Crisp active-phase slice */}
                        <g clipPath={`url(#${clipId})`}>
                          <path d={revPath} fill="none" stroke="var(--signal-bull)" strokeWidth="3.2" strokeLinecap="round" />
                          <path d={profPath} fill="none" stroke="var(--signal-info)" strokeWidth="3.2" strokeLinecap="round" />
                          <path d={payPath} fill="none" stroke="#c89f54" strokeWidth="3.2" strokeLinecap="round" />
                        </g>
                      </svg>
                    );
                  })()}
                </div>
              </div>
            </div>
          );
        })()}
      </section>

      {/* SECTION: NUMBERS (Annual Momentum & Quarterly Momentum side-by-side on desktop -> P/E & P/B Ratio) */}
      <section
        id="numbers-start"
        className="scroll-mt-28 mt-12 sm:mt-16 border-t-[6px] border-white/15 pt-8 sm:pt-10 space-y-6 sm:space-y-8"
      >
        <header>
          <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            What do the numbers say?
          </h2>
        </header>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-0 border-t border-[var(--border-subtle)] pt-5">
          {/* LEFT: Annual Momentum */}
          <div className="min-w-0 flex flex-col lg:pr-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[19px] sm:text-[22px] font-semibold tracking-tight leading-tight text-[var(--text-secondary)]">
                  Annual Momentum
                </p>
              </div>
              <div className="flex flex-col items-end gap-1 text-[11px] font-mono text-[var(--text-muted)] shrink-0 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-[2px] bg-[var(--signal-info)]" />
                  {stock.meta.is_financial ? "Income" : "Sales"}
                  {stock.health.revenue_growth_yoy_pct !== null && (
                    <span className="font-semibold text-[var(--signal-info)]">
                      {fmtPct(stock.health.revenue_growth_yoy_pct, true, 1)}
                    </span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  {(() => {
                    const prevP = annualBars.length >= 2 ? annualBars[annualBars.length - 2].profit : null;
                    const currP = annualBars.length >= 2 ? annualBars[annualBars.length - 1].profit : null;
                    const fallbackPct =
                      prevP !== null && currP !== null && prevP !== 0
                        ? ((currP - prevP) / Math.abs(prevP)) * 100
                        : null;
                    const profGrowth = stock.health.earnings_growth_yoy_pct ?? fallbackPct;
                    const isRed = (profGrowth !== null && profGrowth < 0) || Boolean(annualBars[annualBars.length - 1]?.profDrop);
                    return (
                      <>
                        <span
                          className="h-2 w-2 rounded-[2px]"
                          style={{ backgroundColor: isRed ? "var(--signal-bear)" : "var(--signal-bull)" }}
                        />
                        Profit
                        {profGrowth !== null && (
                          <span className={`font-semibold ${profGrowth >= 0 ? TONE_COLOR.bull : TONE_COLOR.bear}`}>
                            {fmtPct(profGrowth, true, 1)}
                          </span>
                        )}
                      </>
                    );
                  })()}
                </span>
              </div>
            </div>

            <div className="mt-5 h-[220px] min-h-[220px] w-full pointer-events-none select-none">
              {annualBars.length >= 2 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart key={`ann-${sym}`} data={annualBars} barGap={6} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="year"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "var(--chart-axis)", fontSize: 11 }}
                    />
                    <YAxis
                      orientation="right"
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={fmtCompactCroreAxis}
                      tick={{ fill: "var(--chart-axis)", fontSize: 11 }}
                      width={44}
                      tickCount={4}
                    />
                    <Bar
                      key="ann-rev-bar"
                      dataKey="revenue"
                      fillOpacity={0.85}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={26}
                      isAnimationActive={false}
                    >
                      {annualBars.map((entry, idx) => (
                        <Cell
                          key={`ann-rev-${idx}`}
                          fill="var(--signal-info)"
                          fillOpacity={0.9}
                        />
                      ))}
                    </Bar>
                    <Bar
                      key="ann-prof-bar"
                      dataKey="profit"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={26}
                      isAnimationActive={false}
                    >
                      {annualBars.map((entry, idx) => (
                        <Cell
                          key={`ann-prof-${idx}`}
                          fill={entry.profDrop ? "var(--signal-bear)" : "var(--signal-bull)"}
                          fillOpacity={entry.profDrop ? 0.16 : 0.92}
                          stroke={entry.profDrop ? "var(--signal-bear)" : "none"}
                          strokeWidth={entry.profDrop ? 1.5 : 0}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center font-reader text-sm text-[var(--text-muted)]">
                  Annual financial history not available yet.
                </div>
              )}
            </div>

          </div>

          {/* RIGHT: Quarterly Momentum (side-by-side on desktop with vertical divider like vs. Nifty 500 & 52W) */}
          {recentQuarters.length >= 2 && (
            <div
              id="ratio"
              className="min-w-0 flex flex-col border-t border-[var(--border-subtle)] pt-6 lg:border-t-0 lg:border-l lg:border-[var(--border-subtle)] lg:pl-8 lg:pt-0"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-[19px] sm:text-[22px] font-semibold tracking-tight leading-tight text-[var(--text-secondary)]">
                  Quarterly Momentum
                </p>
                <div className="flex flex-col items-end gap-1 text-[11px] font-mono text-[var(--text-muted)] shrink-0 tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-[2px]" style={{ backgroundColor: "var(--bar-q-sales)" }} />
                    {stock.meta.is_financial ? "Income" : "Sales"}
                    {qSalesGrowthPct !== null && (
                      <span
                        className="font-semibold"
                        style={{ color: qSalesGrowthPct >= 0 ? "var(--bar-q-sales)" : "var(--text-primary)" }}
                      >
                        {fmtPct(qSalesGrowthPct, true, 1)}
                      </span>
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-[2px]"
                      style={{
                        backgroundColor:
                          (qProfitGrowthPct !== null && qProfitGrowthPct < 0) ||
                          Boolean(recentQuarters[recentQuarters.length - 1]?.profDrop)
                            ? "var(--signal-bear)"
                            : "var(--bar-q-profit)",
                      }}
                    />
                    Profit
                    {qProfitGrowthPct !== null && (
                      <span
                        className="font-semibold"
                        style={{ color: qProfitGrowthPct >= 0 ? "var(--bar-q-profit)" : "var(--signal-bear)" }}
                      >
                        {fmtPct(qProfitGrowthPct, true, 1)}
                      </span>
                    )}
                  </span>
                </div>
              </div>

              <div className="mt-5 h-[220px] min-h-[220px] w-full pointer-events-none select-none">
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart key={`q-${sym}`} data={recentQuarters} barGap={8} barCategoryGap="20%" margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="period"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "var(--chart-axis)", fontSize: 11 }}
                    />
                    <YAxis
                      orientation="right"
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={fmtCompactCroreAxis}
                      tick={{ fill: "var(--chart-axis)", fontSize: 11 }}
                      width={46}
                      tickCount={4}
                    />
                    <Bar
                      key="q-rev-bar"
                      dataKey="revenue"
                      fillOpacity={0.9}
                      radius={[5, 5, 0, 0]}
                      maxBarSize={88}
                      isAnimationActive={false}
                    >
                      {recentQuarters.map((entry, idx) => (
                        <Cell
                          key={`q-rev-${idx}`}
                          fill="var(--bar-q-sales)"
                          fillOpacity={0.9}
                        />
                      ))}
                    </Bar>
                    <Bar
                      key="q-prof-bar"
                      dataKey="profit"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={88}
                      isAnimationActive={false}
                    >
                      {recentQuarters.map((entry, idx) => (
                        <Cell
                          key={`q-prof-${idx}`}
                          fill={entry.profDrop ? "var(--signal-bear)" : "var(--bar-q-profit)"}
                          fillOpacity={entry.profDrop ? 0.16 : 0.92}
                          stroke={entry.profDrop ? "var(--signal-bear)" : "none"}
                          strokeWidth={entry.profDrop ? 1.5 : 0}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

            </div>
          )}
        </div>

        <div id="ratio-heading" className="scroll-mt-28">
          <PriceTagGauge stock={stock} verdict={priceTag} peerAverages={peerAverages} />
        </div>


      </section>

      {/* SECTION: PRICE (above "Both sides of the story") */}
      <section id="price" className="scroll-mt-28 mt-12 sm:mt-16 border-t-[6px] border-white/15 pt-8 sm:pt-10 space-y-6 sm:space-y-8">
        <header>
          <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            How is the market treating it?
          </h2>
        </header>

        <div className="border-t border-[var(--border-subtle)] pt-6">
          <StoryPriceChart
            symbol={sym}
            companyName={shortName}
            history={stock.price_history_weekly}
            weinstein={stock.stage_analysis.weinstein}
            trendMood={trendMood}
          />
        </div>

      </section>

      {/* SECTION: BALANCE */}
      <section id="balance" className="scroll-mt-28 mt-12 sm:mt-16 border-t-[6px] border-white/15 pt-8 sm:pt-10 space-y-6 sm:space-y-8">
        <header>
          <h2 className="font-display heading-quiet text-2xl font-medium">
            Both sides of the story
          </h2>
        </header>

        <div className="grid grid-cols-1 gap-8 border-t border-[var(--border-subtle)] pt-6 md:grid-cols-2">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--signal-bull)] shrink-0" />
              <h3 className="font-display text-xl font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
                Key Strengths
              </h3>
            </div>
            <ul className="space-y-3">
              {stock.pros_and_cons.pros.length ? (
                stock.pros_and_cons.pros.map((pro, i) => (
                  <li
                    key={i}
                    className="flex gap-2.5 font-reader text-[15.5px] leading-relaxed text-[var(--text-primary)]/90"
                  >
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--signal-bull)]" />
                    <span>{pro}</span>
                  </li>
                ))
              ) : (
                <li className="font-reader text-sm text-[var(--text-muted)]">
                  No automated highlights yet.
                </li>
              )}
            </ul>
          </div>

          <div className="space-y-4 md:border-l md:border-[var(--border-subtle)] md:pl-8">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[var(--signal-bear)] shrink-0" />
              <h3 className="font-display text-xl font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
                Risks &amp; Watchouts
              </h3>
            </div>
            <ul className="space-y-3">
              {stock.pros_and_cons.cons.length ? (
                stock.pros_and_cons.cons.map((con, i) => (
                  <li
                    key={i}
                    className="flex gap-2.5 font-reader text-[15.5px] leading-relaxed text-[var(--text-primary)]/90"
                  >
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--signal-bear)]" />
                    <span>{con}</span>
                  </li>
                ))
              ) : (
                <li className="font-reader text-sm text-[var(--text-muted)]">
                  No major automated watchouts flagged.
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* Dividend Check (left) + Who Runs It (right on laptop, below on mobile) */}
        {(true || officers.length > 0) && (
          <div className="grid grid-cols-1 gap-8 border-t border-[var(--border-subtle)] pt-6 lg:grid-cols-12">
            {!stock.dividends?.has_dividends ? (
              <div
                className={`${
                  officers.length > 0 ? "lg:col-span-5" : "lg:col-span-12"
                } flex flex-col justify-center`}
              >
                <p className="font-display text-base sm:text-[18px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                  Dividend:
                </p>
                <p className={`mt-2 font-display hero-tight text-2xl font-semibold ${TONE_COLOR.bear}`}>
                  No dividend provided
                </p>
              </div>
            ) : (
              <div
                className={`${
                  officers.length > 0 ? "lg:col-span-5" : "lg:col-span-12"
                } flex flex-col justify-center gap-4`}
              >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-display text-base sm:text-[18px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                    Dividend:
                  </p>
                  <p className="mt-2 font-display hero-tight text-4xl font-semibold text-[var(--text-primary)] tabular-nums">
                    {stock.dividends.current_yield_pct !== null
                      ? fmtPct(stock.dividends.current_yield_pct, false, 2)
                      : "—"}
                  </p>
                </div>

                {dividendBars.length >= 2 && (
                  <div className="h-[92px] w-[156px] sm:w-[172px] shrink-0 pointer-events-none select-none">
                    <ResponsiveContainer width="100%" height={92}>
                      <BarChart data={dividendBars} margin={{ top: 6, right: 0, left: 0, bottom: 0 }}>
                        <XAxis
                          dataKey="year"
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(y: number) => `'${String(y).slice(-2)}`}
                          tick={{ fill: "var(--chart-axis)", fontSize: 10 }}
                        />
                        <YAxis
                          orientation="right"
                          axisLine={false}
                          tickLine={false}
                          width={34}
                          tickCount={3}
                          tickFormatter={(v: number) => `₹${Math.round(v)}`}
                          tick={{ fill: "var(--chart-axis)", fontSize: 9.5 }}
                        />
                        <Bar
                          dataKey="dps"
                          fill="var(--signal-bull)"
                          fillOpacity={0.85}
                          radius={[3, 3, 0, 0]}
                          maxBarSize={16}
                          isAnimationActive={false}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          )}

            {/* Who Runs It (right of Dividend Check on laptop, below on mobile) */}
            {officers.length > 0 && (
              <div
                className={`${
                  true
                    ? "border-t border-[var(--border-subtle)] pt-6 lg:col-span-7 lg:border-t-0 lg:border-l lg:border-[var(--border-subtle)] lg:pl-8 lg:pt-0"
                    : "lg:col-span-12"
                } space-y-4`}
              >
                <p className="font-display text-base sm:text-[18px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                  Who Runs It?
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {officers.map((person, idx) => (
                    <div
                      key={`${person.name}-${idx}`}
                      className="flex items-start gap-3.5 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 transition-colors hover:border-[var(--border-strong)]"
                    >
                      <span
                        aria-hidden="true"
                        className="flex h-10 w-10 shrink-0 items-end justify-center overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                      >
                        <svg viewBox="0 0 40 40" className="h-full w-full" fill="currentColor">
                          <circle cx="20" cy="15.5" r="7" opacity="0.8" />
                          <path d="M5 42V38c0-7.456 6.716-13.5 15-13.5S35 30.544 35 38v4H5Z" opacity="0.8" />
                        </svg>
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-[14.5px] sm:text-[15px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] leading-snug">
                          {person.name}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-[var(--text-muted)]">
                          {person.title}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4:5 SHAREABLE ONE-PAGER SNAPSHOT (RIGHT BEFORE DEEP DIVE) */}
      <OnePagerSnapshot stock={stock} />

      {/* LAYER 3: DISCOVERABLE ON-DEMAND DEEP DIVE */}
      <section id="deep-dive" className="scroll-mt-28 mt-12 sm:mt-16 border-t-[6px] border-white/15 pt-8 sm:pt-10 space-y-6 sm:space-y-8">
        <div className="studio-card rounded-[4px] p-5 sm:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2.5 min-w-0">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
                <Layers className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                <span>Deep Dive</span>
              </div>
              <h3 className="font-display text-lg sm:text-xl font-medium tracking-[-0.02em] text-[var(--text-primary)]">
                Raw Financial Statements &amp; Valuation Lab
              </h3>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed">
                Want the full numbers behind {shortName}?
              </p>
            </div>

            <Link
              href={`/stock/${sym}/deep-dive`}
              prefetch={false}
              className="pressable shrink-0 inline-flex items-center justify-center gap-2 rounded-[4px] bg-white px-6 py-3.5 text-sm font-bold text-[#09090A] shadow-[0_10px_28px_-10px_rgba(255,255,255,0.35)] hover:opacity-95"
            >
              <span>Open Deep Dive</span>
              <ArrowUpRight className="h-4 w-4 stroke-[2.5]" />
            </Link>
          </div>
        </div>

        {/* Peer Links */}
        {peers.length > 0 && (
          <div className="pt-8 border-t border-[var(--border-subtle)]">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] mb-4">
              Read next in {stock.meta.nse_industry}
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {peers.map((peer) => (
                <Link
                  key={peer.symbol}
                  href={`/stock/${peer.symbol}`}
                  prefetch={false}
                  className="pressable group rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 flex items-center justify-between gap-3 hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CompanyLogo
                      symbol={peer.symbol}
                      companyName={peer.company_name}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-medium text-[var(--text-primary)]">
                        {peer.symbol}
                      </p>
                      <p className="truncate text-xs text-[var(--text-muted)]">
                        {shortCompanyName(peer.company_name)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                      {fmtPrice(peer.current_price)}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--text-primary)]" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
