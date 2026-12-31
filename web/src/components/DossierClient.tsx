"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  User,
  Users,
} from "lucide-react";
import {
  LIFECYCLE_BADGE,
  LIFECYCLE_STAGES,
  fmtCroreCompact,
  fmtMultiple,
  fmtPct,
  fmtPrice,
  fmtShortDate,
} from "@/lib/format";
import { RATING_CATEGORIES } from "@/lib/ratings";
import { recordRecentVisit, useWatchlist } from "@/lib/watchlist";
import type {
  IndexStockSummary,
  Officer,
  RatingCategory,
  StockDetail,
  ThesisBucket,
} from "@/lib/types";
import { LifecycleBadge, WeinsteinBadge } from "./StageBadge";
import { StampRating } from "./StampRating";
import { ConvictionRadar } from "./ConvictionRadar";
import { ValuationThermometer } from "./ValuationThermometer";
import { PriceWaveChart } from "./PriceWaveChart";
import { DividendSafetyPanel } from "./DividendSafetyPanel";
import { FinancialsPanel } from "./FinancialsPanel";
import { ValuationSandbox } from "./ValuationSandbox";

type ChapterId = "pulse" | "edge" | "clocks" | "value" | "cash" | "verdict";

const CHAPTERS: { id: ChapterId; label: string }[] = [
  { id: "pulse", label: "Pulse" },
  { id: "edge", label: "01 Edge" },
  { id: "clocks", label: "02 Clocks" },
  { id: "value", label: "03 Value" },
  { id: "cash", label: "04 Cash" },
  { id: "verdict", label: "05 Verdict" },
];

const CATEGORY_TO_CHAPTER: Record<RatingCategory, ChapterId> = {
  business: "edge",
  moat: "edge",
  moatDirection: "edge",
  growth: "clocks",
  valuation: "value",
  management: "verdict",
  risk: "verdict",
};

function buildSynthesis(stock: StockDetail): string {
  const { meta, market, health, stage_analysis, valuation_bands } = stock;
  const short = meta.company_name.replace(/ Ltd\.?$/i, "");
  const lc = stage_analysis.lifecycle.stage;
  const wNum = stage_analysis.weinstein.stage_number;

  const lcPhrase: Record<string, string> = {
    Startup: "an early-stage",
    "Hyper Growth": "a high-growth",
    "Operating Leverage": "a scaling compounder",
    "Capital Return": "a mature cash-return",
    Decline: "a turnaround / declining",
  };

  const wPhrase =
    wNum === 2
      ? "advancing in Stage 2"
      : wNum === 1
      ? "basing in Stage 1"
      : wNum === 3
      ? "topping in Stage 3"
      : wNum === 4
      ? "declining in Stage 4"
      : "in a transitional trend";

  const activeBand = meta.is_financial
    ? valuation_bands?.pb ?? valuation_bands?.pe
    : valuation_bands?.pe ?? valuation_bands?.pb;

  const valPhrase = activeBand
    ? activeBand.zone === "Cheap"
      ? `priced cheaply (${activeBand.label} ${activeBand.current.toFixed(1)}x vs. 5Y median ${activeBand.q50.toFixed(1)}x)`
      : activeBand.zone === "Fair"
      ? `priced near fair value (${activeBand.label} ${activeBand.current.toFixed(1)}x vs. median ${activeBand.q50.toFixed(1)}x)`
      : activeBand.zone === "Rich"
      ? `trading on a rich multiple (${activeBand.label} ${activeBand.current.toFixed(1)}x vs. median ${activeBand.q50.toFixed(1)}x)`
      : `trading at an elevated premium (${activeBand.label} ${activeBand.current.toFixed(1)}x vs. median ${activeBand.q50.toFixed(1)}x)`
    : meta.is_financial && market.price_to_book
    ? `trading at ${market.price_to_book.toFixed(2)}x book`
    : market.trailing_pe
    ? `trading at ${market.trailing_pe.toFixed(1)}x trailing earnings`
    : "with limited historical multiple coverage";

  const roe = health.roe_pct;
  const roePhrase =
    roe === null || roe === undefined
      ? ""
      : roe >= 20
      ? `, generating standout ${roe.toFixed(1)}% ROE`
      : roe >= 14
      ? `, delivering healthy ${roe.toFixed(1)}% ROE`
      : roe >= 8
      ? `, posting steady ${roe.toFixed(1)}% ROE`
      : `, with modest ${roe.toFixed(1)}% ROE`;

  return `${short} is ${lcPhrase[lc] ?? "a"} ${lc.toLowerCase()} business currently ${wPhrase}, ${valPhrase}${roePhrase}.`;
}

function officerInitials(name: string): string {
  const cleaned = name.replace(/^(Mr\.|Ms\.|Mrs\.|Dr\.|Shri|Smt\.)\s*/i, "").trim();
  const parts = cleaned.split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")).toUpperCase();
}

export function DossierClient({
  stock,
  peers,
}: {
  stock: StockDetail;
  peers: IndexStockSummary[];
}) {
  const [activeChapter, setActiveChapter] = useState<ChapterId>("pulse");
  const [copied, setCopied] = useState(false);
  const { watchlist, hydrated, setBucket, setNote, setRating, clearRatings } = useWatchlist();

  const {
    meta,
    market,
    health,
    stage_analysis,
    pros_and_cons,
    valuation_bands,
    dividends,
    officers,
    financials,
    price_history_weekly,
  } = stock;

  const saved = hydrated ? watchlist[meta.symbol] : undefined;
  const ratings = saved?.ratings ?? {};
  const ratedCount = RATING_CATEGORIES.filter((c) => typeof ratings[c.key] === "number").length;
  const phaseNum =
    stage_analysis.lifecycle.phase_number ??
    Math.max(1, LIFECYCLE_STAGES.indexOf(stage_analysis.lifecycle.stage) + 1);
  const shortName = meta.company_name.replace(/ Ltd\.?$/i, "");

  const compareTarget = useMemo(() => {
    if (peers.length > 0) return peers[0].symbol;
    return meta.symbol === "HDFCBANK" ? "ICICIBANK" : "HDFCBANK";
  }, [peers, meta.symbol]);

  const synthesis = useMemo(() => buildSynthesis(stock), [stock]);

  useEffect(() => {
    recordRecentVisit(meta.symbol);
  }, [meta.symbol]);

  useEffect(() => {
    const sections = CHAPTERS.map((c) => document.getElementById(c.id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveChapter(visible[0].target.id as ChapterId);
        }
      },
      { rootMargin: "-140px 0px -55% 0px", threshold: [0, 0.2, 0.5] }
    );

    for (const el of sections) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const jumpTo = (id: ChapterId) => {
    setActiveChapter(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleJumpToCategory = (cat: RatingCategory) => {
    jumpTo(CATEGORY_TO_CHAPTER[cat]);
  };

  const copyMarkdownDossier = () => {
    const ratingLines = RATING_CATEGORIES.map((c) => {
      const val = ratings[c.key];
      return `- **${c.label}:** ${typeof val === "number" ? `${val}/5 (${c.scaleLabels[val - 1]})` : "Not rated"}`;
    });

    const lines = [
      `# ${meta.company_name} (NSE: ${meta.symbol}) — scripr.in Dossier`,
      `> ${synthesis}`,
      "",
      `- **Price:** ${fmtPrice(market.current_price)} | **Market Cap:** ${fmtCroreCompact(market.market_cap_cr)}`,
      `- **Lifecycle:** Phase ${phaseNum} (${stage_analysis.lifecycle.stage})`,
      `- **Weinstein:** ${stage_analysis.weinstein.stage}`,
      `- **ROE:** ${fmtPct(health.roe_pct)} | **Net Margin:** ${fmtPct(health.profit_margin_pct)} | **Div Yield:** ${fmtPct(market.dividend_yield_pct, false, 2)}`,
      `- **Verdict:** ${saved?.bucket ? saved.bucket.toUpperCase() : "Unassigned"} (${ratedCount}/7 rated)`,
      "",
      "## Strengths",
      ...pros_and_cons.pros.map((p) => `- ${p}`),
      "",
      "## Watchouts",
      ...pros_and_cons.cons.map((c) => `- ${c}`),
      "",
      "## Conviction Scorecard",
      ...ratingLines,
      saved?.note ? `\n## Thesis Note\n${saved.note}` : "",
    ];
    navigator.clipboard.writeText(lines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-10 pb-12">
      {/* Floating Chapter Jump Rail */}
      <nav
        aria-label="Dossier chapters"
        className="sticky top-[68px] sm:top-[76px] z-30 -mx-1 px-1"
      >
        <div className="glass-chrome rounded-full border border-[var(--border-subtle)] px-2 py-1.5 shadow-[var(--shadow-float)] flex items-center justify-between gap-2 overflow-hidden">
          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
            {CHAPTERS.map((ch) => {
              const active = activeChapter === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => jumpTo(ch.id)}
                  className={`shrink-0 rounded-full px-3 sm:px-3.5 py-1.5 text-[11px] font-mono font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? "bg-[var(--accent)] text-[var(--accent-contrast,#FFFDFA)] shadow-sm"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {ch.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => jumpTo("verdict")}
            className="hidden md:inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 font-mono text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors cursor-pointer"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            {ratedCount}/7 Stamped
          </button>
        </div>
      </nav>

      {/* THE PULSE — Hero Verdict Sheet */}
      <section
        id="pulse"
        className="scroll-mt-32 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-8 shadow-[var(--shadow-card)] space-y-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-3 min-w-0 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <Link
                href="/"
                className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Home
              </Link>
              <span>·</span>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                {meta.nse_industry}
              </span>
              <span className="hidden sm:inline">·</span>
              <span className="hidden sm:inline font-mono text-[10px]">
                Updated {fmtShortDate(meta.fetched_at.slice(0, 10))}
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-baseline gap-3">
                <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-[var(--text-primary)] leading-[1.08]">
                  {shortName}
                </h1>
                <span className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--text-secondary)]">
                  NSE: {meta.symbol}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <LifecycleBadge stage={stage_analysis.lifecycle.stage} size="md" />
                <WeinsteinBadge stageNumber={stage_analysis.weinstein.stage_number} size="md" />
              </div>
            </div>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-1 ml-auto sm:ml-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
              Spot Price
            </p>
            <p className="font-display text-3xl sm:text-4xl font-semibold tabular-nums text-[var(--text-primary)]">
              {fmtPrice(market.current_price)}
            </p>
            <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
              <span>{fmtCroreCompact(market.market_cap_cr)}</span>
              {market.pct_from_52w_high !== null && (
                <>
                  <span>·</span>
                  <span>{fmtPct(market.pct_from_52w_high, true)} vs 52W H</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Auto-generated Plain-English Synthesis */}
        <div
          className="rounded-[4px] border border-[var(--border-subtle)] border-l-4 bg-[var(--bg-elevated)]/60 px-5 py-4"
          style={{ borderLeftColor: "var(--accent)" }}
        >
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)] mb-1">
            In One Sentence
          </p>
          <p className="font-display text-base sm:text-lg leading-relaxed text-[var(--text-primary)]">
            {synthesis}
          </p>
        </div>

        {/* Quick Actions: Verdict Stamps, Compare Link, Conviction Pill */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)] mr-1">
              Stance:
            </span>
            {(["buy", "watch", "pass"] as ThesisBucket[]).map((b) => {
              const active = saved?.bucket === b;
              const style = active
                ? {
                    backgroundColor:
                      b === "buy"
                        ? "var(--teal)"
                        : b === "watch"
                        ? "var(--ochre)"
                        : "var(--crimson, var(--accent))",
                    color: "#FFFDFA",
                    borderColor: "transparent",
                  }
                : undefined;
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBucket(meta.symbol, active ? null : b)}
                  style={style}
                  className={`rounded-full border px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    active
                      ? "shadow-sm"
                      : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {b}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/compare?a=${meta.symbol}&b=${compareTarget}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--indigo)] hover:text-[var(--indigo)] transition-colors"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Compare vs {compareTarget}
            </Link>

            <button
              type="button"
              onClick={() => jumpTo("verdict")}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-mono text-xs font-bold tabular-nums cursor-pointer transition-opacity hover:opacity-90"
              style={{
                backgroundColor: "var(--accent-soft, color-mix(in srgb, var(--accent) 12%, transparent))",
                color: "var(--accent-text, var(--accent))",
              }}
            >
              Conviction {ratedCount}/7
            </button>
          </div>
        </div>

        {/* Key KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
          {meta.is_financial ? (
            <>
              <Kpi
                label="Price / Book"
                value={fmtMultiple(market.price_to_book, 2)}
                sub={`BVPS ${fmtPrice(market.book_value_per_share)}`}
              />
              <Kpi
                label="Trailing P/E"
                value={fmtMultiple(market.trailing_pe)}
                sub={`Fwd ${fmtMultiple(market.forward_pe)}`}
              />
            </>
          ) : (
            <>
              <Kpi
                label="Trailing P/E"
                value={fmtMultiple(market.trailing_pe)}
                sub={`Fwd ${fmtMultiple(market.forward_pe)}`}
              />
              <Kpi
                label="EV / EBITDA"
                value={fmtMultiple(market.ev_to_ebitda)}
                sub={`P/B ${fmtMultiple(market.price_to_book, 2)}`}
              />
            </>
          )}
          <Kpi label="ROE" value={fmtPct(health.roe_pct)} sub={`ROA ${fmtPct(health.roa_pct)}`} />
          <Kpi
            label="Net Margin (TTM)"
            value={fmtPct(health.profit_margin_pct)}
            sub={`Op ${fmtPct(health.operating_margin_pct)}`}
          />
          <Kpi
            label="Div Yield"
            value={fmtPct(market.dividend_yield_pct, false, 2)}
            sub={`Payout ${fmtPct(market.payout_ratio_pct)}`}
          />
          <Kpi
            label="14-Day RSI"
            value={stage_analysis.weinstein.rsi14?.toFixed(1) ?? "—"}
            sub={`6M vs N500 ${fmtPct(stage_analysis.weinstein.rs_6m_vs_nifty_pct, true)}`}
          />
        </div>
      </section>

      {/* CHAPTER I · Business & Competitive Edge */}
      <section id="edge" className="scroll-mt-32 space-y-5">
        <ChapterHeading
          numeral="Chapter I"
          title="Business & Competitive Edge"
          subtitle="What the franchise actually sells, how big the moat stands against Nifty 500 peers, and whether its advantage is widening."
        />

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
            <h3 className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
              <Building2 className="h-3.5 w-3.5 text-[var(--indigo)]" />
              Franchise Brief
            </h3>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {meta.business_summary ?? "No business summary available for this symbol."}
            </p>
            <div className="flex flex-wrap items-center gap-4 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)]">
              {meta.employees && (
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                  <Users className="h-3.5 w-3.5" />
                  {meta.employees.toLocaleString("en-IN")} employees
                </span>
              )}
              {meta.website && /^https?:\/\//i.test(meta.website) && (
                <a
                  href={meta.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--indigo)] hover:underline"
                >
                  Official website <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
            <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
              Scale & Revenue Profile
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <Kpi
                label={meta.is_financial ? "TTM Income" : "TTM Revenue"}
                value={fmtCroreCompact(health.revenue_ttm_cr)}
                sub={`${fmtPct(health.revenue_growth_yoy_pct, true)} YoY`}
              />
              <Kpi
                label="Market Cap"
                value={fmtCroreCompact(market.market_cap_cr)}
                sub={meta.sector || meta.nse_industry}
              />
              <Kpi
                label="Op. Margin"
                value={fmtPct(health.operating_margin_pct)}
                sub={`Net ${fmtPct(health.profit_margin_pct)}`}
              />
              <Kpi
                label="Free Cash Flow"
                value={meta.is_financial ? "N/A (Bank)" : fmtCroreCompact(health.free_cashflow_cr)}
                sub={meta.is_financial ? "Use ROE & P/B" : "Trailing 12M"}
              />
            </div>
          </div>
        </div>

        {/* Peer Comparison Table */}
        <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                Industry Bench
              </p>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Nifty 50 {meta.nse_industry} Peers
              </h3>
            </div>
            <div className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
              {meta.symbol} ROE:{" "}
              <strong style={{ color: "var(--teal)" }}>{fmtPct(health.roe_pct)}</strong> · Net:{" "}
              <strong className="text-[var(--text-primary)]">
                {fmtPct(health.profit_margin_pct)}
              </strong>
            </div>
          </div>
          <PeersTable
            currentSymbol={meta.symbol}
            peers={peers}
            isFinancial={meta.is_financial}
          />
        </div>

        {/* Inline Stamp Ratings: Business, Moat, Durability */}
        <div className="grid gap-3 md:grid-cols-3">
          <StampRating
            category="business"
            companyName={shortName}
            value={ratings.business}
            onChange={(v) => setRating(meta.symbol, "business", v)}
            compact
          />
          <StampRating
            category="moat"
            companyName={shortName}
            value={ratings.moat}
            onChange={(v) => setRating(meta.symbol, "moat", v)}
            compact
          />
          <StampRating
            category="moatDirection"
            companyName={shortName}
            value={ratings.moatDirection}
            onChange={(v) => setRating(meta.symbol, "moatDirection", v)}
            compact
          />
        </div>
      </section>

      {/* CHAPTER II · The Two Clocks */}
      <section id="clocks" className="scroll-mt-32 space-y-5">
        <ChapterHeading
          numeral="Chapter II"
          title="The Two Clocks"
          subtitle="Aligning business maturity (Lifecycle Phase) with market momentum (Weinstein Stage & RSI) tells you what kind of bet you are making."
        />

        {/* Editorial Lifecycle Phase Curve */}
        <EditorialLifecyclePanel
          companyName={shortName}
          lifecycle={stage_analysis.lifecycle}
          dividendYieldPct={market.dividend_yield_pct}
        />

        {/* Weinstein Price Wave + RSI Dial + Nifty Alpha */}
        <PriceWaveChart
          symbol={meta.symbol}
          history={price_history_weekly}
          weinstein={stage_analysis.weinstein}
        />

        {/* Growth Momentum Snapshot + Stamp */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <Kpi
            label="Rev Growth (YoY)"
            value={fmtPct(health.revenue_growth_yoy_pct, true)}
            sub="Trailing"
          />
          <Kpi
            label="Earnings Growth"
            value={fmtPct(health.earnings_growth_yoy_pct, true)}
            sub="YoY"
          />
          <Kpi
            label="Annual Rev CAGR"
            value={fmtPct(stage_analysis.lifecycle.metrics_used.revenue_cagr_pct, true)}
            sub="Filing window"
          />
          <Kpi
            label="6M RS vs Nifty"
            value={fmtPct(stage_analysis.weinstein.rs_6m_vs_nifty_pct, true)}
            sub={`12M: ${fmtPct(stage_analysis.weinstein.rs_12m_vs_nifty_pct, true)}`}
          />
        </div>

        <StampRating
          category="growth"
          companyName={shortName}
          value={ratings.growth}
          onChange={(v) => setRating(meta.symbol, "growth", v)}
        />
      </section>

      {/* CHAPTER III · Valuation & Margin of Safety */}
      <section id="value" className="scroll-mt-32 space-y-5">
        <ChapterHeading
          numeral="Chapter III"
          title="Valuation & Margin of Safety"
          subtitle="Where the multiple sits in its own 5-year history, paired with a 2-year Bear / Base / Bull scenario desk."
        />

        <ValuationThermometer
          bands={valuation_bands}
          currentPrice={market.current_price}
          isFinancial={meta.is_financial}
        />

        <ValuationSandbox
          market={market}
          health={health}
          isFinancial={meta.is_financial}
        />

        <StampRating
          category="valuation"
          companyName={shortName}
          value={ratings.valuation}
          onChange={(v) => setRating(meta.symbol, "valuation", v)}
        />
      </section>

      {/* CHAPTER IV · Money In, Money Out */}
      <section id="cash" className="scroll-mt-32 space-y-5">
        <ChapterHeading
          numeral="Chapter IV"
          title="Money In, Money Out"
          subtitle="Annual and quarterly financial statements, cash conversion, and dividend payout safety across the cycle."
        />

        <FinancialsPanel
          symbol={meta.symbol}
          financials={financials}
          health={health}
          market={market}
          isFinancial={meta.is_financial}
        />

        <DividendSafetyPanel dividends={dividends} />
      </section>

      {/* CHAPTER V · Leadership, Risks & Final Verdict */}
      <section id="verdict" className="scroll-mt-32 space-y-6">
        <ChapterHeading
          numeral="Chapter V"
          title="Leadership, Risks & Final Verdict"
          subtitle="Weigh executive continuity and quantitative watchouts, stamp your final ratings, and seal your written thesis."
        />

        {/* Executive Roster */}
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Key Officers & Leadership
            </h3>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              {officers?.length ?? 0} disclosed
            </span>
          </div>
          <EditorialOfficersGrid officers={officers} />
        </div>

        {/* Quantitative Risk Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <Kpi
            label="Beta (Volatility)"
            value={market.beta?.toFixed(2) ?? "—"}
            sub="vs Nifty"
          />
          <Kpi
            label="Debt / Equity"
            value={
              meta.is_financial
                ? "N/A (Bank)"
                : health.debt_to_equity !== null
                ? `${health.debt_to_equity.toFixed(1)}%`
                : "—"
            }
            sub={
              meta.is_financial
                ? "Check CET1 / CAR"
                : `Cash ${fmtCroreCompact(health.total_cash_cr)}`
            }
          />
          <Kpi
            label="From 52W High"
            value={fmtPct(market.pct_from_52w_high, true)}
            sub={`High ${fmtPrice(market.fifty_two_week_high)}`}
          />
          <Kpi
            label="Technical Stage"
            value={`Stage ${stage_analysis.weinstein.stage_number ?? "—"}`}
            sub={stage_analysis.weinstein.sub_stage}
          />
        </div>

        {/* Balanced Strengths vs Watchouts Scale */}
        <div className="grid gap-4 md:grid-cols-2">
          <div
            className="rounded-[4px] border border-[var(--border-subtle)] border-t-[3px] bg-[var(--bg-surface)] p-5 space-y-3"
            style={{ borderTopColor: "var(--teal)" }}
          >
            <h3
              className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em]"
              style={{ color: "var(--teal)" }}
            >
              <CheckCircle2 className="h-4 w-4" />
              Strengths
            </h3>
            <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
              {pros_and_cons.pros.map((pro, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span
                    className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold"
                    style={{
                      backgroundColor: "var(--teal-soft, color-mix(in srgb, var(--teal) 14%, transparent))",
                      color: "var(--teal)",
                    }}
                  >
                    {i + 1}
                  </span>
                  <span className="leading-snug">{pro}</span>
                </li>
              ))}
            </ul>
          </div>

          <div
            className="rounded-[4px] border border-[var(--border-subtle)] border-t-[3px] bg-[var(--bg-surface)] p-5 space-y-3"
            style={{ borderTopColor: "var(--crimson, var(--accent))" }}
          >
            <h3
              className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em]"
              style={{ color: "var(--crimson, var(--accent))" }}
            >
              <AlertTriangle className="h-4 w-4" />
              Watchouts
            </h3>
            <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
              {pros_and_cons.cons.map((con, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span
                    className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold"
                    style={{
                      backgroundColor:
                        "var(--crimson-soft, color-mix(in srgb, var(--accent) 14%, transparent))",
                      color: "var(--crimson, var(--accent))",
                    }}
                  >
                    {i + 1}
                  </span>
                  <span className="leading-snug">{con}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Inline Leadership & Risk Stamps */}
        <div className="grid gap-3 md:grid-cols-2">
          <StampRating
            category="management"
            companyName={shortName}
            value={ratings.management}
            onChange={(v) => setRating(meta.symbol, "management", v)}
            compact
          />
          <StampRating
            category="risk"
            companyName={shortName}
            value={ratings.risk}
            onChange={(v) => setRating(meta.symbol, "risk", v)}
            compact
          />
        </div>

        {/* Final Verdict Desk: Conviction Radar + Personal Thesis */}
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5">
            <ConvictionRadar
              ratings={ratings}
              lifecycleStage={stage_analysis.lifecycle.stage}
              phaseNumber={phaseNum}
              onJumpToCategory={handleJumpToCategory}
              onReset={() => clearRatings(meta.symbol)}
            />
          </div>

          <div className="lg:col-span-7 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                  Permanent Record
                </p>
                <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                  Your Verdict & Thesis Note
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Stored locally in your browser · {ratedCount}/7 dimensions stamped
                </p>
              </div>
              <button
                type="button"
                onClick={copyMarkdownDossier}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" style={{ color: "var(--teal)" }} />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copied Markdown!" : "Copy Markdown Dossier"}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {(["buy", "watch", "pass"] as ThesisBucket[]).map((b) => {
                const active = saved?.bucket === b;
                const style = active
                  ? {
                      backgroundColor:
                        b === "buy"
                          ? "var(--teal)"
                          : b === "watch"
                          ? "var(--ochre)"
                          : "var(--crimson, var(--accent))",
                      color: "#FFFDFA",
                      borderColor: "transparent",
                    }
                  : undefined;
                return (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBucket(meta.symbol, active ? null : b)}
                    style={style}
                    className={`rounded-[4px] border py-3 font-mono text-xs font-bold uppercase tracking-[0.14em] transition-all cursor-pointer ${
                      active
                        ? "shadow-sm"
                        : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {b}
                  </button>
                );
              })}
            </div>

            <textarea
              value={saved?.note ?? ""}
              onChange={(e) => setNote(meta.symbol, e.target.value)}
              rows={5}
              placeholder={`Document your ${meta.symbol} thesis: core edge, key catalyst, valuation anchor, and what would prove you wrong...`}
              className="w-full rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-muted)]">
              <span>
                Pair this dossier against a peer in the{" "}
                <Link
                  href={`/compare?a=${meta.symbol}&b=${compareTarget}`}
                  className="font-semibold text-[var(--indigo)] underline underline-offset-4"
                >
                  Compare Arena →
                </Link>
              </span>
              <span className="font-mono text-[10px] tabular-nums">
                {saved?.updatedAt
                  ? `Saved ${fmtShortDate(saved.updatedAt.slice(0, 10))}`
                  : "Unsaved draft"}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function ChapterHeading({
  numeral,
  title,
  subtitle,
}: {
  numeral: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="space-y-1.5 border-b border-[var(--border-subtle)] pb-3">
      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
        {numeral}
      </p>
      <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
        {title}
      </h2>
      <p className="text-sm text-[var(--text-secondary)] max-w-2xl">{subtitle}</p>
    </div>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 px-3.5 py-3">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        {label}
      </p>
      <p className="mt-1 font-display text-xl font-semibold tabular-nums text-[var(--text-primary)]">
        {value}
      </p>
      <p className="font-mono text-[10px] tabular-nums text-[var(--text-muted)] truncate">{sub}</p>
    </div>
  );
}

function EditorialLifecyclePanel({
  companyName,
  lifecycle,
  dividendYieldPct,
}: {
  companyName: string;
  lifecycle: StockDetail["stage_analysis"]["lifecycle"];
  dividendYieldPct?: number | null;
}) {
  const phaseNum =
    lifecycle.phase_number ?? Math.max(1, LIFECYCLE_STAGES.indexOf(lifecycle.stage) + 1);
  const style = LIFECYCLE_BADGE[lifecycle.stage];
  const mu = lifecycle.metrics_used;
  const zoneX = (phaseNum - 1) * 100;
  const isDecline = phaseNum === 5;
  const phaseColor = isDecline ? "var(--crimson, var(--accent))" : "var(--teal)";

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <div className="lg:col-span-5 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-start gap-4">
          <div className="relative flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
            <svg viewBox="0 0 80 80" className="absolute inset-1 h-[calc(100%-8px)] w-[calc(100%-8px)] -rotate-90">
              <circle
                cx="40"
                cy="40"
                r="32"
                fill="none"
                stroke="var(--border-strong)"
                strokeWidth="5"
                opacity="0.45"
              />
              <circle
                cx="40"
                cy="40"
                r="32"
                fill="none"
                stroke={phaseColor}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={`${(phaseNum / 5) * 201} 201`}
              />
            </svg>
            <span className="font-display text-2xl font-semibold text-[var(--text-primary)] leading-none">
              {phaseNum}
            </span>
            <span className="font-mono text-[8px] font-bold uppercase tracking-widest text-[var(--text-muted)] mt-0.5">
              Phase
            </span>
          </div>

          <div className="space-y-1.5 min-w-0">
            <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] leading-tight">
              {companyName} sits in{" "}
              <span className={style.text}>
                {lifecycle.stage}
              </span>
            </h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{style.desc}</p>
          </div>
        </div>

        <ul className="space-y-1.5 text-xs text-[var(--text-secondary)] border-t border-[var(--border-subtle)] pt-3">
          {lifecycle.reasoning.map((r, i) => (
            <li key={i} className="flex items-start gap-2">
              <span
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: phaseColor }}
              />
              <span>{r}</span>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap gap-1.5 font-mono text-[10px] tabular-nums">
          <span className="rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2.5 py-0.5 text-[var(--text-secondary)]">
            Rev CAGR {fmtPct(mu.revenue_cagr_pct, true)}
          </span>
          <span className="rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2.5 py-0.5 text-[var(--text-secondary)]">
            Net {fmtPct(mu.profit_margin_pct)}
          </span>
          <span className="rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2.5 py-0.5 text-[var(--text-secondary)]">
            Yield {fmtPct(dividendYieldPct ?? mu.dividend_yield_pct, false, 2)}
          </span>
        </div>

        {lifecycle.recommended_focus.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {lifecycle.recommended_focus.map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold"
                style={{
                  backgroundColor: "var(--indigo-soft, color-mix(in srgb, var(--indigo) 12%, transparent))",
                  color: "var(--indigo)",
                }}
              >
                <CheckCircle2 className="h-3 w-3" />
                {item}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Editorial Growth Cycle Curve */}
      <div className="lg:col-span-7 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Corporate Lifecycle Curve
          </span>
          <span className="font-mono text-[11px] text-[var(--text-secondary)]">
            Active: <strong className="text-[var(--text-primary)]">{lifecycle.stage}</strong>
          </span>
        </div>

        <svg viewBox="0 0 500 185" className="w-full h-44 sm:h-52 overflow-visible">
          <rect
            x={zoneX}
            y={8}
            width={100}
            height={146}
            rx={10}
            fill={isDecline ? "var(--crimson, #D14D28)" : "var(--teal, #0F6E56)"}
            fillOpacity={0.1}
            stroke={phaseColor}
            strokeOpacity={0.4}
            strokeWidth={1}
          />
          {[100, 200, 300, 400].map((x) => (
            <line
              key={x}
              x1={x}
              y1={10}
              x2={x}
              y2={154}
              stroke="var(--border-strong)"
              strokeOpacity={0.5}
              strokeDasharray="3 3"
            />
          ))}
          <line
            x1={0}
            y1={108}
            x2={500}
            y2={108}
            stroke="var(--border-strong)"
            strokeWidth={1}
          />
          <text x={4} y={102} fill="var(--text-muted)" fontSize="9" fontFamily="monospace">
            ₹0
          </text>

          {/* Revenue Curve */}
          <path
            d="M 10 105 C 90 102, 170 76, 260 52 C 340 30, 420 26, 488 46"
            fill="none"
            stroke="var(--indigo, #1D3C5E)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <text
            x="150"
            y="66"
            fill="var(--indigo, #1D3C5E)"
            fontSize="10"
            fontWeight="600"
            transform="rotate(-14 150 66)"
          >
            Revenue
          </text>

          {/* Profits Curve */}
          <path
            d="M 10 112 C 65 138, 120 144, 170 120 C 225 94, 290 66, 390 60 C 435 58, 468 72, 490 96"
            fill="none"
            stroke="var(--teal, #0F6E56)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <text
            x="235"
            y="92"
            fill="var(--teal, #0F6E56)"
            fontSize="10"
            fontWeight="600"
            transform="rotate(-10 235 92)"
          >
            Profits
          </text>

          {/* Payouts Curve */}
          <path
            d="M 215 108 C 280 108, 330 88, 390 88 C 435 88, 465 98, 490 116"
            fill="none"
            stroke="var(--ochre, #B47B1E)"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          <text x="330" y="103" fill="var(--ochre, #B47B1E)" fontSize="9.5" fontWeight="600">
            Payouts
          </text>

          {[1, 2, 3, 4, 5].map((n) => {
            const cx = (n - 1) * 100 + 50;
            const active = n === phaseNum;
            return (
              <g key={n}>
                <circle
                  cx={cx}
                  cy={24}
                  r={11}
                  fill={active ? phaseColor : "var(--bg-elevated)"}
                  stroke={active ? "var(--bg-surface)" : "var(--border-strong)"}
                  strokeWidth={active ? 2 : 1}
                />
                <text
                  x={cx}
                  y={28}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="monospace"
                  fill={active ? "#FFFDFA" : "var(--text-muted)"}
                >
                  {n}
                </text>
                <text
                  x={cx}
                  y={173}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight={active ? "700" : "500"}
                  fill={active ? "var(--text-primary)" : "var(--text-muted)"}
                >
                  {LIFECYCLE_STAGES[n - 1]}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function EditorialOfficersGrid({ officers }: { officers?: Officer[] }) {
  if (!officers || officers.length === 0) {
    return (
      <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-sm text-[var(--text-secondary)]">
        Executive officer details were not returned for this ticker in the latest snapshot. Check
        the company&apos;s annual report on NSE for full governance disclosures.
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {officers.map((o) => (
        <div
          key={`${o.name}-${o.title}`}
          className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex items-start gap-3.5 hover:border-[var(--border-strong)] transition-colors"
        >
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-sm font-semibold"
            style={{
              backgroundColor:
                "var(--indigo-soft, color-mix(in srgb, var(--indigo) 12%, transparent))",
              color: "var(--indigo)",
            }}
          >
            {officerInitials(o.name) || <User className="h-4 w-4" />}
          </div>
          <div className="min-w-0 space-y-1">
            <h4 className="font-display text-base font-semibold text-[var(--text-primary)] leading-tight">
              {o.name}
            </h4>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wide text-[var(--accent)] leading-snug">
              {o.title}
            </p>
            <div className="flex flex-wrap gap-2 font-mono text-[10px] text-[var(--text-muted)] pt-0.5 tabular-nums">
              {o.age && <span>Age {o.age}</span>}
              {o.total_pay_cr !== null && <span>· ₹{o.total_pay_cr.toFixed(2)} Cr</span>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function PeersTable({
  currentSymbol,
  peers,
  isFinancial,
}: {
  currentSymbol: string;
  peers: IndexStockSummary[];
  isFinancial: boolean;
}) {
  if (peers.length === 0) {
    return (
      <p className="text-xs text-[var(--text-muted)]">
        No other Nifty 50 peers share this exact NSE industry classification.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-[var(--border-subtle)] font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <th className="py-2.5 pr-3">Peer</th>
            <th className="px-2.5 py-2.5 text-right">Mkt Cap</th>
            <th className="px-2.5 py-2.5 text-right">{isFinancial ? "P/B" : "P/E"}</th>
            <th className="px-2.5 py-2.5 text-right">ROE</th>
            <th className="px-2.5 py-2.5">Stage</th>
            <th className="px-2.5 py-2.5 text-right">6M RS</th>
            <th className="py-2.5 pl-2 text-right">Matchup</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]">
          {peers.map((p) => (
            <tr key={p.symbol} className="hover:bg-[var(--bg-elevated)]/40 transition-colors">
              <td className="py-3 pr-3">
                <Link
                  href={`/stock/${p.symbol}`}
                  className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
                >
                  {p.symbol}
                  <ArrowUpRight className="h-3 w-3 text-[var(--text-muted)]" />
                </Link>
              </td>
              <td className="px-2.5 py-3 text-right font-mono tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                {fmtCroreCompact(p.market_cap_cr)}
              </td>
              <td className="px-2.5 py-3 text-right font-mono tabular-nums text-[var(--text-primary)]">
                {isFinancial ? fmtMultiple(p.price_to_book, 2) : fmtMultiple(p.trailing_pe)}
              </td>
              <td className="px-2.5 py-3 text-right font-mono tabular-nums text-[var(--text-primary)]">
                {fmtPct(p.roe_pct)}
              </td>
              <td className="px-2.5 py-3">
                <WeinsteinBadge stageNumber={p.weinstein_stage_number} />
              </td>
              <td
                className="px-2.5 py-3 text-right font-mono font-semibold tabular-nums"
                style={{
                  color:
                    (p.rs_6m_vs_nifty_pct ?? 0) >= 0
                      ? "var(--teal)"
                      : "var(--crimson, var(--accent))",
                }}
              >
                {fmtPct(p.rs_6m_vs_nifty_pct, true)}
              </td>
              <td className="py-3 pl-2 text-right">
                <Link
                  href={`/compare?a=${currentSymbol}&b=${p.symbol}`}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 font-mono text-[10px] font-semibold text-[var(--text-secondary)] hover:border-[var(--indigo)] hover:text-[var(--indigo)] transition-colors whitespace-nowrap"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  vs
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
