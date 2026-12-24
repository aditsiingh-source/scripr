"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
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
import { CompanyLogo } from "@/components/CompanyLogo";
import { ObsidianVeinBg, getObsidianVariant } from "@/components/ObsidianVeinBg";
import { IndiaFootprintMap } from "@/components/IndiaFootprintMap";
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

type ChapterId = "story" | "price" | "ratio" | "balance" | "deep-dive";

const CHAPTERS: { id: Exclude<ChapterId, "deep-dive">; label: string }[] = [
  { id: "story", label: "Story" },
  { id: "price", label: "Price" },
  { id: "ratio", label: "Ratio" },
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
}: {
  stock: StockDetail;
  peers: IndexStockSummary[];
}) {
  const [activeChapter, setActiveChapter] = useState<ChapterId>("story");

  const sym = stock.meta.symbol;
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
      { id: "price", elId: "price" },
      { id: "ratio", elId: "ratio-heading" },
      { id: "balance", elId: "balance" },
      { id: "deep-dive", elId: "deep-dive" },
    ];

    const onScroll = () => {
      const threshold = window.innerHeight * 0.6;
      let current: ChapterId = "story";
      for (const t of targets) {
        const el = document.getElementById(t.elId);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= threshold) {
          current = t.id;
        }
      }
      setActiveChapter(current);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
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
    return stock.financials.annual_income_cr
      .filter((r) => r.revenue !== null || r.net_income !== null)
      .slice(-5)
      .map((r) => ({
        year: fmtYearLabel(r.period),
        revenue: r.revenue !== null ? Math.round(r.revenue) : 0,
        profit: r.net_income !== null ? Math.round(r.net_income) : 0,
      }));
  }, [stock.financials.annual_income_cr]);

  const officers = (stock.officers ?? []).slice(0, 4);
  const recentQuarters = useMemo(
    () =>
      (stock.financials.quarterly_income_cr ?? [])
        .filter((q) => q.revenue !== null || q.net_income !== null)
        .slice(-3)
        .map((q) => {
          const d = new Date(`${q.period}T00:00:00`);
          const label = Number.isNaN(d.getTime())
            ? q.period.slice(0, 7)
            : d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
          return {
            period: label,
            revenue: q.revenue !== null ? Math.round(q.revenue) : 0,
            profit: q.net_income !== null ? Math.round(q.net_income) : 0,
          };
        }),
    [stock.financials.quarterly_income_cr]
  );
  const week52Series = useMemo(
    () =>
      stock.price_history_weekly
        .filter((b) => b.close !== null && b.close > 0)
        .slice(-52)
        .map((b) => ({
          date: b.date,
          close: b.close as number,
        })),
    [stock.price_history_weekly]
  );
  const { week52Min, week52Max, week52Curr } = useMemo(() => {
    const vals = week52Series.map((b) => b.close);
    if (!vals.length) {
      return { week52Min: 0, week52Max: 100, week52Curr: null as number | null };
    }
    return {
      week52Min: Math.min(...vals),
      week52Max: Math.max(...vals),
      week52Curr: vals[vals.length - 1],
    };
  }, [week52Series]);
  const week52Domain = useMemo(() => {
    const span = week52Max - week52Min || week52Max * 0.08 || 1;
    return [Math.max(0, week52Min - span * 0.08), week52Max + span * 0.08] as const;
  }, [week52Min, week52Max]);

  return (
    <div key={sym} className="mx-auto max-w-5xl overflow-x-clip px-3 sm:px-6 pb-28 pt-3 sm:pt-20">
      {/* Obsidian Gallery Hero — bronze statue framed cleanly above the price divider on all 50 stocks */}
      <section className="dossier-enter-hero relative overflow-hidden rounded-[18px] sm:rounded-[22px] border border-white/10 bg-[var(--bg-canvas)]">
        {/* UPPER BAND: Dual-theme Obsidian & Gold kintsugi hero */}
        <div className="relative overflow-hidden p-4 pb-5 sm:p-10 sm:pb-8 lg:p-12 lg:pb-10">
          <ObsidianVeinBg variant={getObsidianVariant(sym)} />

          <div className="relative z-10 flex flex-col gap-5 sm:gap-8">
            {/* Connective Tissue Breadcrumb */}
            <div className="flex flex-nowrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Link
                  href="/"
                  className="pressable shrink-0 inline-flex items-center gap-1.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11.5px] sm:text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] whitespace-nowrap"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Home
                </Link>
                <span className="hidden sm:inline text-[var(--text-muted)] text-xs">/</span>
                <span className="hidden sm:inline truncate max-w-[180px] text-xs text-[var(--text-muted)]">
                  {stock.meta.nse_industry}
                </span>
                <span className="hidden sm:inline text-[var(--text-muted)] text-xs">/</span>
                <span className="hidden sm:inline font-mono text-xs text-[var(--text-primary)]">
                  {sym}
                </span>
              </div>
            </div>

            {/* Identity + Giant Tight-Tracked Name (+ Price inline on desktop only) */}
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-6">
              <div className="space-y-3 sm:space-y-5 min-w-0 max-w-2xl">
                <div className="flex items-center gap-3 sm:gap-4">
                  <CompanyLogo
                    symbol={sym}
                    companyName={stock.meta.company_name}
                    website={stock.meta.website}
                    size="lg"
                    className="shrink-0 sm:h-16 sm:w-16"
                  />
                  <div className="min-w-0">
                    <h1 className="font-display hero-tight text-[30px] sm:text-6xl lg:text-[4.5rem] font-semibold text-[var(--text-primary)] leading-[0.98] break-words">
                      {shortName}
                    </h1>
                    {stock.market.market_cap_cr !== null && (
                      <p className="mt-1 font-mono text-[11px] sm:text-xs text-[var(--text-secondary)] tabular-nums">
                        Mcap {fmtCroreCompact(stock.market.market_cap_cr)}
                      </p>
                    )}
                  </div>
                </div>

                <p className="font-reader italic text-[14.5px] sm:text-[1.45rem] leading-[1.42] text-[var(--text-primary)]/90 max-w-xl">
                  {hook}
                </p>
              </div>

              {/* Desktop inline price + sector */}
              <div className="hidden md:block shrink-0 text-right">
                <p className="font-display hero-tight text-5xl font-semibold text-[var(--text-primary)] tabular-nums">
                  {fmtPrice(stock.market.current_price)}
                </p>
                <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                  {stock.meta.nse_industry}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* LOWER BAND: Mobile price + sector row only below the hairline divider */}
        <div className="md:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-display hero-tight text-[26px] font-semibold text-[var(--text-primary)] tabular-nums shrink-0">
              {fmtPrice(stock.market.current_price)}
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-secondary)] truncate text-right">
              {stock.meta.nse_industry}
            </p>
          </div>
        </div>
      </section>

      {/* Floating Chapter Jump Pill — click-through row (pointer-events only on pill fill) */}
      <nav
        aria-label="Story chapters"
        className="dossier-enter-pill pointer-events-none sticky top-[56px] md:top-[14px] z-40 md:z-50 mt-7 flex justify-center"
      >
        <div className="pointer-events-auto inline-flex max-w-full items-center gap-0.5 sm:gap-1 rounded-full border border-white/14 bg-[#101012]/96 px-1 py-1 sm:px-2 sm:py-1.5 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.95)] backdrop-blur-xl">
          {CHAPTERS.map((ch) => {
            const isActive = activeChapter === ch.id;
            return (
              <a
                key={ch.id}
                href={`#${ch.id}`}
                onClick={() => setActiveChapter(ch.id)}
                className={`pressable shrink-0 rounded-full px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-[11px] sm:text-xs font-medium whitespace-nowrap ${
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
          <Link
            href={`/stock/${sym}/deep-dive`}
            className={`pressable shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-medium whitespace-nowrap ${
              activeChapter === "deep-dive"
                ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Layers className="h-3 w-3 opacity-80" />
            <span className="sm:hidden">Deep</span>
            <span className="hidden sm:inline">Deep Dive</span>
          </Link>
        </div>
      </nav>

      {/* SECTION: STORY */}
      <section id="story" className="dossier-enter-body scroll-mt-28 mt-10 sm:mt-14 space-y-6 sm:space-y-8">
        <header>
          <h2 className="font-display heading-quiet text-[19px] sm:text-2xl font-medium">
            What does {shortName} actually do?
          </h2>
        </header>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-x-10 lg:gap-y-7">
          {/* 1. Compact Story Paragraph (Top-left on desktop, 1st on mobile — chips removed) */}
          <div className="lg:col-span-6 lg:col-start-1 lg:row-start-1">
            <p className="font-reader text-[15.5px] sm:text-[16px] leading-[1.6] text-[var(--text-primary)]/90">
              {overview.paragraph}
            </p>
          </div>

          {/* 2. India Footprint Map (Right column spanning both rows on desktop, 2nd / above chart on mobile) */}
          <div className="lg:col-span-6 lg:col-start-7 lg:row-start-1 lg:row-span-2 border-t border-[var(--border-subtle)] pt-5 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0 flex flex-col justify-center">
            <IndiaFootprintMap symbol={sym} companyName={shortName} />
          </div>

          {/* 3. Income/Sales vs. Profit Chart (Bottom-left on desktop, 3rd on mobile) */}
          <div className="lg:col-span-6 lg:col-start-1 lg:row-start-2 border-t border-[var(--border-subtle)] pt-5 flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {stock.meta.is_financial ? "Income vs. Profit" : "Sales vs. Profit"}
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-mono text-[var(--text-muted)] shrink-0 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-[2px] bg-[var(--signal-info)]" />
                  {stock.meta.is_financial ? "Income" : "Sales"}
                  {annualBars.length > 0 && (
                    <span className="text-[var(--text-primary)]">
                      {fmtCompactCroreAxis(annualBars[annualBars.length - 1].revenue)}
                    </span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-[2px] bg-[var(--signal-bull)]" />
                  Profit
                  {annualBars.length > 0 && (
                    <span className="text-[var(--text-primary)]">
                      {fmtCompactCroreAxis(annualBars[annualBars.length - 1].profit)}
                    </span>
                  )}
                </span>
              </div>
            </div>

            <div className="mt-5 h-[220px] min-h-[220px] w-full pointer-events-none select-none">
              {annualBars.length >= 2 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={annualBars} barGap={6} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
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
                      dataKey="revenue"
                      fill="var(--signal-info)"
                      fillOpacity={0.78}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={26}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="profit"
                      fill="var(--signal-bull)"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={26}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center font-reader text-sm text-[var(--text-muted)]">
                  Annual financial history not available yet.
                </div>
              )}
            </div>

            {/* Sales/Income & Profit YoY Growth % strip right after chart */}
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-3.5">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  {stock.meta.is_financial ? "Income Growth (YoY)" : "Sales Growth (YoY)"}
                </p>
                <p
                  className={`mt-1 font-mono text-[15px] font-semibold tabular-nums ${
                    (stock.health.revenue_growth_yoy_pct ?? 0) >= 0 ? TONE_COLOR.bull : TONE_COLOR.bear
                  }`}
                >
                  {stock.health.revenue_growth_yoy_pct !== null
                    ? fmtPct(stock.health.revenue_growth_yoy_pct, true, 1)
                    : "—"}
                </p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Profit Growth (YoY)
                </p>
                <p
                  className={`mt-1 font-mono text-[15px] font-semibold tabular-nums ${
                    (stock.health.earnings_growth_yoy_pct ?? 0) >= 0 ? TONE_COLOR.bull : TONE_COLOR.bear
                  }`}
                >
                  {stock.health.earnings_growth_yoy_pct !== null
                    ? fmtPct(stock.health.earnings_growth_yoy_pct, true, 1)
                    : "—"}
                </p>
              </div>
            </div>
          </div>
        </div>

      </section>

      {/* SECTION: PRICE */}
      <section id="price" className="scroll-mt-28 mt-12 sm:mt-16 border-t-[6px] border-white/15 pt-8 sm:pt-10 space-y-6 sm:space-y-8">
        <header>
          <h2 className="font-display heading-quiet text-2xl font-medium">
            How is the market treating it?
          </h2>
        </header>

        <StoryPriceChart
          symbol={sym}
          companyName={shortName}
          history={stock.price_history_weekly}
          weinstein={stock.stage_analysis.weinstein}
          trendMood={trendMood}
        />

        {/* 52 Weeks Range Graph — exact min/max/current pinned on right axis, zero text below */}
        {week52Series.length >= 2 && (
          <div className="space-y-3 border-t border-[var(--border-subtle)] pt-6">
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                52 Weeks Range
              </span>
              <span className="font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                {week52Curr !== null && week52Max > 0
                  ? week52Curr < week52Max * 0.995
                    ? `${(((week52Max - week52Curr) / week52Max) * 100).toFixed(1)}% off high`
                    : "Near 52W high"
                  : "—"}
              </span>
            </div>

            <div className="h-[195px] sm:h-[225px] w-full pointer-events-none select-none">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={week52Series} margin={{ top: 14, right: 64, left: 0, bottom: 8 }}>
                  <defs>
                    <linearGradient id={`w52-grad-${sym}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--text-primary)" stopOpacity={0.14} />
                      <stop offset="100%" stopColor="var(--text-primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                  <ReferenceLine
                    y={week52Max}
                    stroke="var(--signal-bull)"
                    strokeDasharray="4 4"
                    strokeOpacity={0.75}
                    label={{
                      value: `₹${Math.round(week52Max).toLocaleString("en-IN")}`,
                      position: "right",
                      fill: "var(--signal-bull)",
                      fontSize: 11,
                      fontWeight: 600,
                      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                    }}
                  />
                  {week52Curr !== null && (
                    <ReferenceLine
                      y={week52Curr}
                      stroke="var(--text-primary)"
                      strokeDasharray="2 3"
                      strokeOpacity={0.45}
                      label={{
                        value: `₹${Math.round(week52Curr).toLocaleString("en-IN")}`,
                        position: "right",
                        fill: "var(--text-primary)",
                        fontSize: 11,
                        fontWeight: 700,
                        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                      }}
                    />
                  )}
                  <ReferenceLine
                    y={week52Min}
                    stroke="var(--signal-bear)"
                    strokeDasharray="4 4"
                    strokeOpacity={0.75}
                    label={{
                      value: `₹${Math.round(week52Min).toLocaleString("en-IN")}`,
                      position: "right",
                      fill: "var(--signal-bear)",
                      fontSize: 11,
                      fontWeight: 600,
                      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                    }}
                  />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(v: string) => {
                      const d = new Date(`${v}T00:00:00`);
                      return Number.isNaN(d.getTime())
                        ? v.slice(0, 7)
                        : d.toLocaleDateString("en-IN", { month: "short" });
                    }}
                    minTickGap={48}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--chart-axis)", fontSize: 11 }}
                    dy={6}
                  />
                  <YAxis
                    domain={week52Domain as [number, number]}
                    hide
                  />
                  <Area
                    type="monotone"
                    dataKey="close"
                    stroke="var(--text-primary)"
                    strokeWidth={2}
                    fill={`url(#w52-grad-${sym})`}
                    dot={false}
                    activeDot={false}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

      </section>

      {/* SECTION: RATIO (Quarterly bar graph sits above the fat divider!) */}
      <section id="ratio" className="scroll-mt-28 mt-10 sm:mt-14 space-y-6 sm:space-y-8">
        {/* Recent Quarterly Momentum grouped BarChart (no fat divider above it) */}
        {recentQuarters.length >= 2 && (
          <div className="border-t border-[var(--border-subtle)] pt-6 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Recent Quarterly Momentum
              </p>
              <div className="flex items-center gap-3 text-[11px] font-mono text-[var(--text-muted)] shrink-0 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-[2px] bg-[var(--signal-info)]" />
                  {stock.meta.is_financial ? "Income" : "Sales"}{" "}
                  <span className="text-[var(--text-primary)]">
                    {fmtCompactCroreAxis(recentQuarters[recentQuarters.length - 1].revenue)}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-[2px] bg-[var(--signal-bull)]" />
                  Profit{" "}
                  <span className="text-[var(--text-primary)]">
                    {fmtCompactCroreAxis(recentQuarters[recentQuarters.length - 1].profit)}
                  </span>
                </span>
              </div>
            </div>

            <div className="h-[200px] min-h-[200px] w-full pointer-events-none select-none">
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={recentQuarters} barGap={8} barCategoryGap="20%" margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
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
                    dataKey="revenue"
                    fill="var(--signal-info)"
                    fillOpacity={0.78}
                    radius={[5, 5, 0, 0]}
                    maxBarSize={88}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="profit"
                    fill="var(--signal-bull)"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={88}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Bulleted aligned key ratios (Label | = | Value), divider sits BELOW them */}
        <ul className="border-t border-[var(--border-subtle)] pt-6 space-y-3">
          {[
            {
              label: "Return on Equity",
              value: stock.health.roe_pct !== null ? fmtPct(stock.health.roe_pct, false, 1) : "—",
            },
            {
              label: "Net Profit Margin",
              value:
                stock.health.profit_margin_pct !== null
                  ? fmtPct(stock.health.profit_margin_pct, false, 1)
                  : "—",
            },
            {
              label: stock.meta.is_financial ? "Return on Asset" : "Debt to Equity",
              value: stock.meta.is_financial
                ? stock.health.roa_pct !== null
                  ? fmtPct(stock.health.roa_pct, false, 2)
                  : "—"
                : stock.health.debt_to_equity !== null
                ? `${(stock.health.debt_to_equity / 100).toFixed(2)}x`
                : "—",
            },
          ].map((row) => (
            <li
              key={row.label}
              className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-4 font-display text-[20px] sm:text-[26px] font-semibold tracking-[-0.03em] leading-tight text-[var(--text-primary)]"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--text-primary)]" />
                <span className="truncate">{row.label}</span>
              </span>
              <span className="text-[var(--text-muted)] font-normal">=</span>
              <span className="tabular-nums text-right min-w-[76px] sm:min-w-[92px]">
                {row.value}
              </span>
            </li>
          ))}
        </ul>

        {/* Fat divider sits RIGHT BEFORE "Where does today's price tag sit?" */}
        <div id="ratio-heading" className="scroll-mt-28 border-t-[6px] border-white/15 pt-8 sm:pt-10 space-y-6 sm:space-y-8">
          <header>
            <h2 className="font-display heading-quiet text-2xl font-medium">
              Where does today’s price tag sit?
            </h2>
          </header>

          <PriceTagGauge stock={stock} verdict={priceTag} />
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
        {(stock.dividends?.has_dividends || officers.length > 0) && (
          <div className="grid grid-cols-1 gap-8 border-t border-[var(--border-subtle)] pt-6 lg:grid-cols-12">
            {stock.dividends?.has_dividends && (
              <div
                className={`${
                  officers.length > 0 ? "lg:col-span-5" : "lg:col-span-12"
                } flex flex-col justify-between gap-4`}
              >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Dividend Check
                  </p>
                  <p className="mt-2 font-display hero-tight text-4xl font-semibold text-[var(--text-primary)] tabular-nums">
                    {stock.dividends.current_yield_pct !== null
                      ? fmtPct(stock.dividends.current_yield_pct, false, 2)
                      : "—"}
                  </p>
                  <p className="mt-1 font-reader text-sm text-[var(--text-secondary)]">
                    {stock.dividends.status_label}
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
              <div className="grid grid-cols-2 gap-4 border-t border-[var(--border-subtle)] pt-3 text-xs">
                <div>
                  <p className="text-[var(--text-muted)]">Streak</p>
                  <p className="mt-0.5 font-mono font-medium text-[var(--text-primary)] tabular-nums">
                    {stock.dividends.streak_years} yrs
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-muted)]">5Y Growth</p>
                  <p
                    className={`mt-0.5 font-mono font-medium tabular-nums ${
                      (stock.dividends.cagr_5y_pct ?? 0) >= 0 ? TONE_COLOR.bull : TONE_COLOR.bear
                    }`}
                  >
                    {stock.dividends.cagr_5y_pct !== null
                      ? fmtPct(stock.dividends.cagr_5y_pct, true, 1)
                      : "—"}
                  </p>
                </div>
              </div>
            </div>
          )}

            {/* Who Runs It (right of Dividend Check on laptop, below on mobile) */}
            {officers.length > 0 && (
              <div
                className={`${
                  stock.dividends?.has_dividends
                    ? "border-t border-[var(--border-subtle)] pt-6 lg:col-span-7 lg:border-t-0 lg:border-l lg:border-[var(--border-subtle)] lg:pl-8 lg:pt-0"
                    : "lg:col-span-12"
                } space-y-4`}
              >
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Who Runs It
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {officers.map((person, idx) => (
                    <div
                      key={`${person.name}-${idx}`}
                      className="flex items-center gap-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                        <User className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {person.name}
                        </p>
                        <p className="truncate text-xs text-[var(--text-muted)]">{person.title}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* LAYER 3: DISCOVERABLE ON-DEMAND DEEP DIVE */}
      <section id="deep-dive" className="scroll-mt-28 mt-12 sm:mt-16 border-t-[6px] border-white/15 pt-8 sm:pt-10 space-y-6 sm:space-y-8">
        <div className="studio-card rounded-[16px] p-5 sm:p-7">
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
                Want the full numbers behind {shortName}? Expand 4-year audited tables, CSV export, and an interactive valuation sandbox.
              </p>
            </div>

            <Link
              href={`/stock/${sym}/deep-dive`}
              className="pressable shrink-0 inline-flex items-center justify-center gap-2 rounded-[12px] bg-white px-6 py-3.5 text-sm font-bold text-[#09090A] shadow-[0_10px_28px_-10px_rgba(255,255,255,0.35)] hover:opacity-95"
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
