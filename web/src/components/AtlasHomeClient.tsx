"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowDownUp,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Clock,
  Compass,
  Flame,
  GitCompareArrows,
  LayoutGrid,
  List,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import type {
  IndexStockSummary,
  LifecycleStageName,
  NiftyIndexPayload,
  ThesisBucket,
} from "@/lib/types";
import {
  LIFECYCLE_STAGES,
  fmtCroreCompact,
  fmtMultiple,
  fmtPct,
  fmtPrice,
  fmtShortDate,
} from "@/lib/format";
import { RATING_CATEGORIES } from "@/lib/ratings";
import { useWatchlist } from "@/lib/watchlist";
import { QuadrantMap } from "./QuadrantMap";
import { LifecycleBadge, WeinsteinBadge } from "./StageBadge";
import { Sparkline } from "./Sparkline";

export interface StockExtra {
  sparkline: number[];
  valZone: "Cheap" | "Fair" | "Rich" | "Expensive" | null;
  valLabel: string | null;
  valMultiple: number | null;
  valMedian: number | null;
  chg6mPct: number | null;
}

type SortKey =
  | "market_cap_cr"
  | "rs_6m_vs_nifty_pct"
  | "ma30w_pct_diff"
  | "trailing_pe"
  | "price_to_book"
  | "roe_pct"
  | "dividend_yield_pct"
  | "rsi14";

type BoardTab = "alpha" | "roe" | "yield" | "oversold";

function shortCompany(name: string): string {
  return name
    .replace(/\bLimited\b\.?/gi, "")
    .replace(/\bLtd\.?(?=\s|$)/gi, "")
    .replace(/\bCorporation\b/gi, "Corp")
    .replace(/\s+/g, " ")
    .trim();
}

function zoneChipStyle(zone: StockExtra["valZone"]) {
  switch (zone) {
    case "Cheap":
      return { bg: "var(--teal-soft)", color: "var(--teal)", label: "Cheap 5Y" };
    case "Fair":
      return { bg: "var(--indigo-soft)", color: "var(--indigo)", label: "Fair 5Y" };
    case "Rich":
      return { bg: "var(--ochre-soft)", color: "var(--ochre)", label: "Rich 5Y" };
    case "Expensive":
      return { bg: "var(--crimson-soft)", color: "var(--crimson)", label: "Stretched 5Y" };
    default:
      return null;
  }
}

function MiniConvictionRing({
  score,
  ratedCount,
}: {
  score: number | null;
  ratedCount: number;
}) {
  const size = 34;
  const r = 13;
  const circ = 2 * Math.PI * r;
  const progress = score !== null ? score / 100 : 0;
  const strokeColor =
    score === null
      ? "var(--border-strong)"
      : score >= 75
      ? "var(--teal)"
      : score >= 55
      ? "var(--indigo)"
      : score >= 40
      ? "var(--ochre)"
      : "var(--crimson)";

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      title={score !== null ? `Conviction ${score}/100 (${ratedCount}/7)` : "Unrated"}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border-subtle)" strokeWidth="2.6" />
        {score !== null && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeDasharray={`${circ * progress} ${circ}`}
          />
        )}
      </svg>
      <span className="font-mono text-[9px] font-bold tabular-nums text-[var(--text-primary)]">
        {score ?? "—"}
      </span>
    </div>
  );
}

export function AtlasHomeClient({
  payload,
  extras,
}: {
  payload: NiftyIndexPayload;
  extras: Record<string, StockExtra>;
}) {
  const router = useRouter();
  const { watchlist, recent, hydrated } = useWatchlist();

  // Universal smart finder
  const [heroInput, setHeroInput] = useState("");
  const [boardTab, setBoardTab] = useState<BoardTab>("alpha");

  // Full directory filters
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("ALL");
  const [lifecycleFilter, setLifecycleFilter] = useState<LifecycleStageName | "ALL">("ALL");
  const [weinsteinFilter, setWeinsteinFilter] = useState<number | "ALL">("ALL");
  const [valFilter, setValFilter] = useState<"ALL" | "Cheap" | "Oversold">("ALL");
  const [bucketFilter, setBucketFilter] = useState<ThesisBucket | "ALL">("ALL");
  const [sortKey, setSortKey] = useState<SortKey>("market_cap_cr");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");

  const stockBySymbol = useMemo(() => {
    const m = new Map<string, IndexStockSummary>();
    for (const s of payload.stocks) m.set(s.symbol, s);
    return m;
  }, [payload.stocks]);

  const sectors = useMemo(
    () => Array.from(new Set(payload.stocks.map((x) => x.nse_industry))).sort(),
    [payload.stocks]
  );

  // Market breadth & highlights
  const wsCounts = useMemo(() => {
    const c: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const s of payload.stocks) {
      if (s.weinstein_stage_number && s.weinstein_stage_number in c) c[s.weinstein_stage_number] += 1;
    }
    return c;
  }, [payload.stocks]);

  const lcCounts = useMemo(() => {
    const c: Record<LifecycleStageName, number> = {
      Startup: 0,
      "Hyper Growth": 0,
      "Operating Leverage": 0,
      "Capital Return": 0,
      Decline: 0,
    };
    for (const s of payload.stocks) c[s.lifecycle_stage] = (c[s.lifecycle_stage] || 0) + 1;
    return c;
  }, [payload.stocks]);

  const topAlpha = useMemo(
    () =>
      [...payload.stocks]
        .filter((s) => s.rs_6m_vs_nifty_pct !== null)
        .sort((a, b) => (b.rs_6m_vs_nifty_pct ?? -999) - (a.rs_6m_vs_nifty_pct ?? -999))[0],
    [payload.stocks]
  );

  const mostOversold = useMemo(
    () =>
      [...payload.stocks]
        .filter((s) => typeof s.rsi14 === "number")
        .sort((a, b) => (a.rsi14 ?? 999) - (b.rsi14 ?? 999))[0],
    [payload.stocks]
  );

  const topYield = useMemo(
    () =>
      [...payload.stocks]
        .filter((s) => typeof s.dividend_yield_pct === "number")
        .sort((a, b) => (b.dividend_yield_pct ?? -1) - (a.dividend_yield_pct ?? -1))[0],
    [payload.stocks]
  );

  const cheapCount = useMemo(
    () => payload.stocks.filter((s) => extras[s.symbol]?.valZone === "Cheap").length,
    [payload.stocks, extras]
  );

  // Saved ratings helper
  const ratingsBySymbol = useMemo(() => {
    const out: Record<string, { score: number | null; count: number; bucket: ThesisBucket | null }> = {};
    if (!hydrated) return out;
    for (const s of payload.stocks) {
      const entry = watchlist[s.symbol];
      if (!entry) continue;
      const vals = RATING_CATEGORIES.map((c) => entry.ratings?.[c.key]).filter(
        (v): v is number => typeof v === "number"
      );
      out[s.symbol] = {
        score: vals.length > 0 ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length / 5) * 100) : null,
        count: vals.length,
        bucket: entry.bucket ?? null,
      };
    }
    return out;
  }, [payload.stocks, watchlist, hydrated]);

  const bucketCounts = useMemo(() => {
    const counts = { buy: 0, watch: 0, pass: 0 };
    if (!hydrated) return counts;
    for (const s of payload.stocks) {
      const b = watchlist[s.symbol]?.bucket;
      if (b) counts[b] += 1;
    }
    return counts;
  }, [payload.stocks, watchlist, hydrated]);

  const reviewedCount = useMemo(() => {
    if (!hydrated) return 0;
    const touched = new Set<string>(recent);
    for (const [sym, entry] of Object.entries(watchlist)) {
      const hasRating = entry.ratings && Object.keys(entry.ratings).length > 0;
      if (entry.bucket || hasRating || entry.note?.trim()) touched.add(sym);
    }
    return touched.size;
  }, [hydrated, recent, watchlist]);

  const pinnedStocks = useMemo(() => {
    if (!hydrated) return [];
    return payload.stocks.filter((s) => watchlist[s.symbol]?.bucket || (ratingsBySymbol[s.symbol]?.count ?? 0) > 0).slice(0, 6);
  }, [hydrated, payload.stocks, watchlist, ratingsBySymbol]);

  const recentStocks = useMemo(() => {
    if (!hydrated) return [];
    return recent.map((sym) => stockBySymbol.get(sym)).filter((x): x is IndexStockSummary => Boolean(x)).slice(0, 6);
  }, [hydrated, recent, stockBySymbol]);

  // Leaderboard top 10
  const leaderboard = useMemo(() => {
    const copy = [...payload.stocks];
    if (boardTab === "alpha") {
      return copy
        .filter((s) => s.rs_6m_vs_nifty_pct !== null)
        .sort((a, b) => (b.rs_6m_vs_nifty_pct ?? -999) - (a.rs_6m_vs_nifty_pct ?? -999))
        .slice(0, 10);
    }
    if (boardTab === "roe") {
      return copy
        .filter((s) => s.roe_pct !== null)
        .sort((a, b) => (b.roe_pct ?? -999) - (a.roe_pct ?? -999))
        .slice(0, 10);
    }
    if (boardTab === "yield") {
      return copy
        .filter((s) => s.dividend_yield_pct !== null)
        .sort((a, b) => (b.dividend_yield_pct ?? -1) - (a.dividend_yield_pct ?? -1))
        .slice(0, 10);
    }
    return copy
      .filter((s) => typeof s.rsi14 === "number")
      .sort((a, b) => (a.rsi14 ?? 999) - (b.rsi14 ?? 999))
      .slice(0, 10);
  }, [payload.stocks, boardTab]);

  // Sector showcases
  const finShowcase = useMemo(
    () =>
      ["HDFCBANK", "ICICIBANK", "SBIN", "BAJFINANCE", "KOTAKBANK"]
        .map((sym) => stockBySymbol.get(sym))
        .filter((x): x is IndexStockSummary => Boolean(x)),
    [stockBySymbol]
  );

  const itShowcase = useMemo(
    () => payload.stocks.filter((s) => s.nse_industry === "Information Technology"),
    [payload.stocks]
  );

  const healthConsumerShowcase = useMemo(
    () =>
      payload.stocks.filter(
        (s) =>
          s.nse_industry === "Healthcare" ||
          s.nse_industry === "Consumer Services" ||
          s.nse_industry === "Consumer Durables"
      ),
    [payload.stocks]
  );

  // Jump helper for quick launchpads
  const jumpFilter = (opts: {
    sector?: string;
    lifecycle?: LifecycleStageName | "ALL";
    weinstein?: number | "ALL";
    val?: "ALL" | "Cheap" | "Oversold";
    sort?: SortKey;
    dir?: "asc" | "desc";
    q?: string;
  }) => {
    setQuery(opts.q ?? "");
    setSector(opts.sector ?? "ALL");
    setLifecycleFilter(opts.lifecycle ?? "ALL");
    setWeinsteinFilter(opts.weinstein ?? "ALL");
    setValFilter(opts.val ?? "ALL");
    setBucketFilter("ALL");
    if (opts.sort) setSortKey(opts.sort);
    if (opts.dir) setSortDir(opts.dir);
    const el = document.getElementById("directory");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Universal smart finder handler
  const smartMatches = useMemo(() => {
    const q = heroInput.trim().toLowerCase();
    if (!q) return [];
    return payload.stocks
      .filter(
        (s) =>
          s.symbol.toLowerCase().includes(q) ||
          s.company_name.toLowerCase().includes(q) ||
          s.nse_industry.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [heroInput, payload.stocks]);

  const handleSmartSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroInput.trim().toLowerCase();
    if (!q) return;
    if (q.includes("compare")) {
      router.push("/compare");
      return;
    }
    if (q.includes("stage 2") || q.includes("breakout")) {
      jumpFilter({ weinstein: 2, sort: "rs_6m_vs_nifty_pct", dir: "desc" });
      return;
    }
    if (q.includes("oversold") || q.includes("rsi")) {
      jumpFilter({ val: "Oversold", sort: "rsi14", dir: "asc" });
      return;
    }
    if (q.includes("cheap") || q.includes("value")) {
      jumpFilter({ val: "Cheap", sort: "trailing_pe", dir: "asc" });
      return;
    }
    if (q.includes("dividend") || q.includes("yield")) {
      jumpFilter({ sort: "dividend_yield_pct", dir: "desc" });
      return;
    }
    if (smartMatches.length > 0) {
      router.push(`/stock/${smartMatches[0].symbol}`);
      return;
    }
    jumpFilter({ q: heroInput.trim() });
  };

  // Filtered directory list
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = payload.stocks.filter((s) => {
      if (q) {
        const hit =
          s.symbol.toLowerCase().includes(q) ||
          s.company_name.toLowerCase().includes(q) ||
          s.nse_industry.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (sector !== "ALL" && s.nse_industry !== sector) return false;
      if (lifecycleFilter !== "ALL" && s.lifecycle_stage !== lifecycleFilter) return false;
      if (weinsteinFilter !== "ALL" && s.weinstein_stage_number !== weinsteinFilter) return false;
      if (valFilter === "Cheap" && extras[s.symbol]?.valZone !== "Cheap") return false;
      if (valFilter === "Oversold" && (s.rsi14 === null || s.rsi14 === undefined || s.rsi14 > 40)) return false;
      if (bucketFilter !== "ALL" && watchlist[s.symbol]?.bucket !== bucketFilter) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      return sortDir === "desc" ? bv - av : av - bv;
    });
  }, [
    payload.stocks,
    extras,
    query,
    sector,
    lifecycleFilter,
    weinsteinFilter,
    valFilter,
    bucketFilter,
    watchlist,
    sortKey,
    sortDir,
  ]);

  const hasFilters =
    query !== "" ||
    sector !== "ALL" ||
    lifecycleFilter !== "ALL" ||
    weinsteinFilter !== "ALL" ||
    valFilter !== "ALL" ||
    bucketFilter !== "ALL";

  const clearFilters = () => {
    setQuery("");
    setSector("ALL");
    setLifecycleFilter("ALL");
    setWeinsteinFilter("ALL");
    setValFilter("ALL");
    setBucketFilter("ALL");
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    else {
      setSortKey(key);
      setSortDir(key === "trailing_pe" || key === "price_to_book" || key === "rsi14" ? "asc" : "desc");
    }
  };

  const filterIdsForMap = useMemo(() => {
    if (!hasFilters) return undefined;
    return new Set(filtered.map((s) => s.symbol));
  }, [hasFilters, filtered]);

  const totalCount = payload.count || 50;

  return (
    <div className="space-y-8 sm:space-y-12">
      {/* 1. ABOVE-THE-FOLD 2-COLUMN COCKPIT (Scales from 1-col phone -> rich 2-col desktop workbench!) */}
      <section className="grid gap-5 lg:grid-cols-12 lg:items-stretch">
        {/* Left: Editorial Hero + Universal Smart Finder */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--teal-soft)] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--teal)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--teal)]" />
                50 / 50 Local Snapshots
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                Updated {fmtShortDate(payload.nifty_last_date)}
              </span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.03] tracking-tight text-[var(--text-primary)]">
              Know the Nifty 50.
              <br />
              <span
                className="inline-block mt-1 rounded-[4px] px-2.5 py-0.5 -ml-2"
                style={{
                  backgroundColor: "var(--accent-soft)",
                  color: "var(--accent-text)",
                }}
              >
                Before the crowd.
              </span>
            </h1>

            <p className="max-w-xl text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              Your private daily research workbench. Dual stage analysis, 5-year valuation
              thermometers, 10-year dividend cushions, and personal conviction radar — instant and
              offline-ready.
            </p>
          </div>

          {/* Universal Smart Finder Box (grows richer on desktop with shortcut hints & intent chips) */}
          <form
            onSubmit={handleSmartSubmit}
            className="surface-card rounded-[4px] p-4 sm:p-5 space-y-3.5 relative overflow-visible"
            style={{
              backgroundImage:
                "radial-gradient(circle at top right, var(--accent-soft), transparent 55%)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div
                  className="flex h-9 w-9 shrink-0 -rotate-3 items-center justify-center rounded-[4px] font-display text-lg font-bold shadow-sm"
                  style={{ backgroundColor: "var(--accent)", color: "var(--accent-contrast)" }}
                >
                  <Search className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Jump or ask anything
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Try a ticker, sector, or intent — we&apos;ll route you straight there.
                  </p>
                </div>
              </div>
              <span className="hidden sm:inline-flex rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                ⌘K anytime
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={heroInput}
                  onChange={(e) => setHeroInput(e.target.value)}
                  placeholder='e.g. "HDFCBANK", "stage 2", "oversold", "cheap", "compare"'
                  className="w-full rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
                {smartMatches.length > 0 && (
                  <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl">
                    {smartMatches.map((m) => (
                      <Link
                        key={m.symbol}
                        href={`/stock/${m.symbol}`}
                        className="flex items-center justify-between px-3.5 py-2 text-xs hover:bg-[var(--bg-elevated)] transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono font-bold text-[var(--text-primary)]">
                            {m.symbol}
                          </span>
                          <span className="truncate text-[var(--text-secondary)]">
                            {shortCompany(m.company_name)}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                          {fmtPrice(m.current_price)}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="submit"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[4px] px-5 py-2.5 text-sm font-semibold transition-all hover:opacity-90 active:scale-[0.98] cursor-pointer"
                style={{ backgroundColor: "var(--accent)", color: "var(--accent-contrast)" }}
              >
                Open
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {[
                { label: "Stage 2 leaders", onClick: () => jumpFilter({ weinstein: 2, sort: "rs_6m_vs_nifty_pct", dir: "desc" }) },
                { label: "Oversold RSI", onClick: () => jumpFilter({ val: "Oversold", sort: "rsi14", dir: "asc" }) },
                { label: `Cheap 5Y (${cheapCount})`, onClick: () => jumpFilter({ val: "Cheap", sort: "trailing_pe", dir: "asc" }) },
                { label: "Top Yield", onClick: () => jumpFilter({ sort: "dividend_yield_pct", dir: "desc" }) },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={chip.onClick}
                  className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
              <Link
                href="/compare"
                className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--indigo-soft)] px-2.5 py-1 font-medium text-[var(--indigo)] hover:opacity-85 transition-opacity"
              >
                <GitCompareArrows className="h-3 w-3" />
                Compare 2
              </Link>
            </div>
          </form>
        </div>

        {/* Right: Daily Nifty 50 Pulse Bento (prominent above the fold on desktop!) */}
        <div className="lg:col-span-5 surface-card rounded-[4px] p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3.5">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                Daily Pulse · ^NSEI
              </p>
              <p className="mt-0.5 font-display text-3xl sm:text-4xl font-semibold tabular-nums text-[var(--text-primary)]">
                {payload.nifty_last_close?.toLocaleString("en-IN", { maximumFractionDigits: 2 }) ?? "—"}
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Your Progress
              </p>
              <p className="mt-0.5 font-display text-2xl font-semibold tabular-nums text-[var(--accent)]">
                {hydrated ? reviewedCount : 0}
                <span className="text-sm font-sans font-normal text-[var(--text-muted)]"> / {totalCount}</span>
              </p>
              <p className="text-[10px] text-[var(--text-muted)]">stocks explored</p>
            </div>
          </div>

          {/* 4-Stage Market Breadth Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[var(--text-primary)]">Weinstein Market Breadth</span>
              <span className="font-mono text-[var(--text-muted)]">{wsCounts[2]} advancing</span>
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)] gap-0.5">
              <button
                type="button"
                onClick={() => jumpFilter({ weinstein: 2 })}
                style={{ width: `${(wsCounts[2] / totalCount) * 100}%`, backgroundColor: "var(--teal)" }}
                className="h-full transition-opacity hover:opacity-80 cursor-pointer"
                title={`Stage 2 Advancing: ${wsCounts[2]}`}
              />
              <button
                type="button"
                onClick={() => jumpFilter({ weinstein: 1 })}
                style={{ width: `${(wsCounts[1] / totalCount) * 100}%`, backgroundColor: "var(--ochre)" }}
                className="h-full transition-opacity hover:opacity-80 cursor-pointer"
                title={`Stage 1 Basing: ${wsCounts[1]}`}
              />
              <button
                type="button"
                onClick={() => jumpFilter({ weinstein: 3 })}
                style={{ width: `${(wsCounts[3] / totalCount) * 100}%`, backgroundColor: "var(--accent)" }}
                className="h-full transition-opacity hover:opacity-80 cursor-pointer"
                title={`Stage 3 Topping: ${wsCounts[3]}`}
              />
              <button
                type="button"
                onClick={() => jumpFilter({ weinstein: 4 })}
                style={{ width: `${(wsCounts[4] / totalCount) * 100}%`, backgroundColor: "var(--crimson)" }}
                className="h-full transition-opacity hover:opacity-80 cursor-pointer"
                title={`Stage 4 Declining: ${wsCounts[4]}`}
              />
            </div>
            <div className="grid grid-cols-4 gap-1 font-mono text-[10px] text-[var(--text-muted)]">
              <button type="button" onClick={() => jumpFilter({ weinstein: 2 })} className="text-left hover:text-[var(--teal)] cursor-pointer">
                <strong style={{ color: "var(--teal)" }}>S2</strong> {wsCounts[2]}
              </button>
              <button type="button" onClick={() => jumpFilter({ weinstein: 1 })} className="text-left hover:text-[var(--ochre)] cursor-pointer">
                <strong style={{ color: "var(--ochre)" }}>S1</strong> {wsCounts[1]}
              </button>
              <button type="button" onClick={() => jumpFilter({ weinstein: 3 })} className="text-left hover:text-[var(--accent)] cursor-pointer">
                <strong style={{ color: "var(--accent)" }}>S3</strong> {wsCounts[3]}
              </button>
              <button type="button" onClick={() => jumpFilter({ weinstein: 4 })} className="text-right hover:text-[var(--crimson)] cursor-pointer">
                <strong style={{ color: "var(--crimson)" }}>S4</strong> {wsCounts[4]}
              </button>
            </div>
          </div>

          {/* 4 Live Signal Mini-Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            {topAlpha && (
              <Link
                href={`/stock/${topAlpha.symbol}`}
                className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 p-3 hover:border-[var(--teal)] transition-colors group"
              >
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[var(--teal)]">
                  <span>6M Alpha #1</span>
                  <TrendingUp className="h-3.5 w-3.5" />
                </div>
                <p className="mt-1 font-mono text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--teal)]">
                  {topAlpha.symbol}
                </p>
                <p className="font-mono text-xs font-semibold tabular-nums" style={{ color: "var(--teal)" }}>
                  {fmtPct(topAlpha.rs_6m_vs_nifty_pct, true)} vs Nifty
                </p>
              </Link>
            )}
            {mostOversold && (
              <Link
                href={`/stock/${mostOversold.symbol}`}
                className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 p-3 hover:border-[var(--crimson)] transition-colors group"
              >
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[var(--crimson)]">
                  <span>Oversold RSI</span>
                  <TrendingDown className="h-3.5 w-3.5" />
                </div>
                <p className="mt-1 font-mono text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--crimson)]">
                  {mostOversold.symbol}
                </p>
                <p className="font-mono text-xs font-semibold tabular-nums" style={{ color: "var(--crimson)" }}>
                  RSI {mostOversold.rsi14?.toFixed(1)}
                </p>
              </Link>
            )}
            {topYield && (
              <Link
                href={`/stock/${topYield.symbol}`}
                className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 p-3 hover:border-[var(--indigo)] transition-colors group"
              >
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[var(--indigo)]">
                  <span>Top Yield</span>
                  <ShieldCheck className="h-3.5 w-3.5" />
                </div>
                <p className="mt-1 font-mono text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--indigo)]">
                  {topYield.symbol}
                </p>
                <p className="font-mono text-xs font-semibold tabular-nums" style={{ color: "var(--indigo)" }}>
                  {fmtPct(topYield.dividend_yield_pct, false, 2)}
                </p>
              </Link>
            )}
            <button
              type="button"
              onClick={() => jumpFilter({ val: "Cheap", sort: "trailing_pe", dir: "asc" })}
              className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 p-3 text-left hover:border-[var(--ochre)] transition-colors group cursor-pointer"
            >
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[var(--ochre)]">
                <span>Value Zone</span>
                <Target className="h-3.5 w-3.5" />
              </div>
              <p className="mt-1 font-mono text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--ochre)]">
                {cheapCount} stocks
              </p>
              <p className="font-mono text-xs text-[var(--text-muted)]">≤30th pct 5Y</p>
            </button>
          </div>
        </div>
      </section>

      {/* 2. QUICK RESEARCH LAUNCHPADS (2 cols mobile -> 3 tablet -> 6x2 dense workbench desktop!) */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
            Quick Lenses
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
            1-Click Screens
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            { label: "Stage 2 Breakouts", sub: `${wsCounts[2]} stocks`, color: "var(--teal)", bg: "var(--teal-soft)", icon: TrendingUp, action: () => jumpFilter({ weinstein: 2, sort: "rs_6m_vs_nifty_pct", dir: "desc" }) },
            { label: "Stage 1 Bases", sub: `${wsCounts[1]} coiling`, color: "var(--ochre)", bg: "var(--ochre-soft)", icon: Clock, action: () => jumpFilter({ weinstein: 1 }) },
            { label: "Hyper Growth", sub: `${lcCounts["Hyper Growth"]} phase 2`, color: "var(--indigo)", bg: "var(--indigo-soft)", icon: Flame, action: () => jumpFilter({ lifecycle: "Hyper Growth" }) },
            { label: "Operating Leverage", sub: `${lcCounts["Operating Leverage"]} phase 3`, color: "var(--teal)", bg: "var(--teal-soft)", icon: Activity, action: () => jumpFilter({ lifecycle: "Operating Leverage" }) },
            { label: "Capital Return", sub: `${lcCounts["Capital Return"]} mature`, color: "var(--indigo)", bg: "var(--indigo-soft)", icon: ShieldCheck, action: () => jumpFilter({ lifecycle: "Capital Return", sort: "dividend_yield_pct", dir: "desc" }) },
            { label: "Oversold Turns", sub: "RSI ≤ 40", color: "var(--crimson)", bg: "var(--crimson-soft)", icon: TrendingDown, action: () => jumpFilter({ val: "Oversold", sort: "rsi14", dir: "asc" }) },
            { label: "Banks & NBFCs", sub: "Financials", color: "var(--indigo)", bg: "var(--indigo-soft)", icon: Compass, action: () => jumpFilter({ sector: "Financial Services" }) },
            { label: "IT & Digital", sub: "Software", color: "var(--accent)", bg: "var(--accent-soft)", icon: Sparkles, action: () => jumpFilter({ sector: "Information Technology" }) },
            { label: "Healthcare", sub: "Pharma & Hosp.", color: "var(--teal)", bg: "var(--teal-soft)", icon: ShieldCheck, action: () => jumpFilter({ sector: "Healthcare" }) },
            { label: "High ROE", sub: "Quality first", color: "var(--ochre)", bg: "var(--ochre-soft)", icon: Target, action: () => jumpFilter({ sort: "roe_pct", dir: "desc" }) },
            { label: "HDFC vs ICICI", sub: "Bank duel", color: "var(--accent)", bg: "var(--accent-soft)", icon: GitCompareArrows, href: "/compare?a=HDFCBANK&b=ICICIBANK" },
            { label: "TCS vs INFY", sub: "IT duel", color: "var(--indigo)", bg: "var(--indigo-soft)", icon: GitCompareArrows, href: "/compare?a=TCS&b=INFY" },
          ].map((tile) => {
            const Icon = tile.icon;
            const inner = (
              <>
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px]"
                  style={{ backgroundColor: tile.bg, color: tile.color }}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 text-left">
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {tile.label}
                  </p>
                  <p className="font-mono text-[10px] text-[var(--text-muted)] truncate">
                    {tile.sub}
                  </p>
                </div>
              </>
            );
            return tile.href ? (
              <Link
                key={tile.label}
                href={tile.href}
                className="surface-card rounded-[4px] p-3 flex items-center gap-2.5 hover:border-[var(--border-strong)] hover:-translate-y-0.5 transition-all"
              >
                {inner}
              </Link>
            ) : (
              <button
                key={tile.label}
                type="button"
                onClick={tile.action}
                className="surface-card rounded-[4px] p-3 flex items-center gap-2.5 hover:border-[var(--border-strong)] hover:-translate-y-0.5 transition-all cursor-pointer"
              >
                {inner}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. PERSONAL WORKSPACE SPLIT (Recently Viewed + Your Conviction Board) */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card rounded-[4px] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-[var(--text-primary)]">
              <Clock className="h-4 w-4 text-[var(--accent)]" />
              Continue Reading
            </h2>
            <span className="font-mono text-[10px] text-[var(--text-muted)]">Stored locally</span>
          </div>

          {recentStocks.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {recentStocks.map((s) => (
                <Link
                  key={s.symbol}
                  href={`/stock/${s.symbol}`}
                  className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 p-3 flex items-center justify-between gap-2 hover:border-[var(--accent)] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-[var(--text-primary)]">
                      {s.symbol}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      {shortCompany(s.company_name)}
                    </p>
                  </div>
                  <Sparkline values={extras[s.symbol]?.sparkline ?? []} width={56} height={24} className="w-14 h-6 shrink-0" />
                </Link>
              ))}
            </div>
          ) : (
            <div
              className="rounded-[4px] border border-dashed border-[var(--border-strong)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(-45deg, transparent, transparent 10px, rgba(148,163,184,0.06) 10px, rgba(148,163,184,0.06) 20px)",
              }}
            >
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Your reading trail appears here
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Open any dossier and pick up right where you left off.
                </p>
              </div>
              <Link
                href="/stock/HDFCBANK"
                className="inline-flex shrink-0 items-center gap-1 rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors"
              >
                Start with HDFCBANK →
              </Link>
            </div>
          )}
        </div>

        <div className="surface-card rounded-[4px] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-[var(--text-primary)]">
              <Bookmark className="h-4 w-4 text-[var(--teal)]" />
              Your Conviction Board
            </h2>
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
              {bucketCounts.buy} Buy · {bucketCounts.watch} Watch · {bucketCounts.pass} Pass
            </span>
          </div>

          {pinnedStocks.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {pinnedStocks.map((s) => {
                const info = ratingsBySymbol[s.symbol];
                return (
                  <Link
                    key={s.symbol}
                    href={`/stock/${s.symbol}`}
                    className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 p-3 flex items-center justify-between gap-2 hover:border-[var(--teal)] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                          {s.symbol}
                        </span>
                        {info?.bucket && (
                          <span
                            className="rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase"
                            style={{
                              backgroundColor:
                                info.bucket === "buy"
                                  ? "var(--teal-soft)"
                                  : info.bucket === "watch"
                                  ? "var(--ochre-soft)"
                                  : "var(--crimson-soft)",
                              color:
                                info.bucket === "buy"
                                  ? "var(--teal)"
                                  : info.bucket === "watch"
                                  ? "var(--ochre)"
                                  : "var(--crimson)",
                            }}
                          >
                            {info.bucket}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-[var(--text-muted)]">
                        {fmtPrice(s.current_price)}
                      </p>
                    </div>
                    <MiniConvictionRing score={info?.score ?? null} ratedCount={info?.count ?? 0} />
                  </Link>
                );
              })}
            </div>
          ) : (
            <div
              className="rounded-[4px] border border-dashed border-[var(--border-strong)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(-45deg, transparent, transparent 10px, rgba(148,163,184,0.06) 10px, rgba(148,163,184,0.06) 20px)",
              }}
            >
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Stamp your first stock conviction
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Rated stocks and Buy / Watch / Pass calls pin right here.
                </p>
              </div>
              <Link
                href="/compare?a=HDFCBANK&b=ICICIBANK"
                className="inline-flex shrink-0 items-center gap-1 rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--teal)] transition-colors"
              >
                Compare Banks →
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* 4. 2-COLUMN NUMBERED LEADERBOARD (01–05 | 06–10 on desktop; crisp 1-col top 6 on mobile!) */}
      <section className="surface-card rounded-[4px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
              Nifty 50 Leaderboards
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Top 10 ranked directly from your latest snapshot.
            </p>
          </div>
          <div className="inline-flex flex-wrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 text-xs font-medium self-start">
            {[
              { k: "alpha" as const, l: "6M Alpha" },
              { k: "roe" as const, l: "Highest ROE" },
              { k: "yield" as const, l: "Top Yield" },
              { k: "oversold" as const, l: "Oversold RSI" },
            ].map((t) => (
              <button
                key={t.k}
                type="button"
                onClick={() => setBoardTab(t.k)}
                className={`rounded-full px-3 py-1 transition-all cursor-pointer ${
                  boardTab === t.k
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm font-semibold"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {t.l}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-x-8 gap-y-1 md:grid-cols-2">
          {leaderboard.map((s, idx) => {
            const metricVal =
              boardTab === "alpha"
                ? fmtPct(s.rs_6m_vs_nifty_pct, true)
                : boardTab === "roe"
                ? fmtPct(s.roe_pct)
                : boardTab === "yield"
                ? fmtPct(s.dividend_yield_pct, false, 2)
                : `RSI ${s.rsi14?.toFixed(1) ?? "—"}`;
            const metricColor =
              boardTab === "oversold" ? "var(--crimson)" : "var(--teal)";

            return (
              <Link
                key={s.symbol}
                href={`/stock/${s.symbol}`}
                className={`items-center justify-between gap-3 rounded-[4px] border-b border-[var(--border-subtle)] py-2.5 px-2 hover:bg-[var(--bg-elevated)]/65 transition-colors ${
                  idx >= 6 ? "hidden md:flex" : "flex"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs font-semibold text-[var(--text-muted)] w-5 tabular-nums">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-[var(--text-primary)]">
                      {s.symbol}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate max-w-[160px] sm:max-w-[210px]">
                      {shortCompany(s.company_name)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Sparkline
                    values={extras[s.symbol]?.sparkline ?? []}
                    width={64}
                    height={22}
                    className="hidden sm:block w-16 h-5"
                  />
                  <span
                    className="font-mono text-xs font-bold tabular-nums w-16 text-right"
                    style={{ color: metricColor }}
                  >
                    {metricVal}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 5. ASYMMETRIC BENTO SHOWCASE — Financial Services (scales HDFCBANK to giant 2x2 hero on desktop!) */}
      {finShowcase.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
                01 · Sector Spotlight
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
                Financial Heavyweights
              </h2>
            </div>
            <button
              type="button"
              onClick={() => jumpFilter({ sector: "Financial Services" })}
              className="text-xs font-semibold text-[var(--indigo)] hover:underline cursor-pointer"
            >
              All Financial Services →
            </button>
          </div>

          <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-4 lg:auto-rows-[minmax(170px,auto)]">
            {finShowcase.map((s, idx) => {
              const ex = extras[s.symbol];
              const z = zoneChipStyle(ex?.valZone ?? null);
              const isHero = idx === 0;
              return (
                <Link
                  key={s.symbol}
                  href={`/stock/${s.symbol}`}
                  className={`surface-card rounded-[4px] p-5 flex flex-col justify-between gap-4 hover:border-[var(--accent)] hover:-translate-y-0.5 transition-all group ${
                    isHero ? "md:col-span-2 lg:row-span-2 lg:p-7" : ""
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-bold text-[var(--text-muted)]">
                          {s.symbol}
                        </span>
                        <h3
                          className={`font-display font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors ${
                            isHero ? "text-2xl sm:text-3xl mt-0.5" : "text-lg"
                          }`}
                        >
                          {shortCompany(s.company_name)}
                        </h3>
                      </div>
                      {z && (
                        <span
                          className="shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold"
                          style={{ backgroundColor: z.bg, color: z.color }}
                        >
                          {z.label}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <WeinsteinBadge stageNumber={s.weinstein_stage_number} />
                      {isHero && <LifecycleBadge stage={s.lifecycle_stage} />}
                    </div>
                  </div>

                  {/* Sparkline scales MUCH larger inside the 2x2 desktop hero card! */}
                  <div className={isHero ? "my-2" : ""}>
                    <Sparkline
                      values={ex?.sparkline ?? []}
                      width={isHero ? 360 : 180}
                      height={isHero ? 92 : 42}
                      className={`w-full ${isHero ? "h-24 lg:h-36" : "h-10"}`}
                    />
                  </div>

                  <div className="flex items-end justify-between border-t border-[var(--border-subtle)] pt-3">
                    <div>
                      <p className={`font-mono font-bold tabular-nums text-[var(--text-primary)] ${isHero ? "text-2xl" : "text-base"}`}>
                        {fmtPrice(s.current_price)}
                      </p>
                      <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                        P/B {fmtMultiple(s.price_to_book, 2)} · ROE {fmtPct(s.roe_pct)}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[var(--accent)]">
                      {isHero ? "Open Dossier" : "Open"}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 6. HORIZONTAL SWIPE CAROUSELS (IT & Digital + Consumer & Healthcare) */}
      <ShowcaseCarousel
        eyebrow="02 · Swipe Collection"
        title="IT & Digital Compounders"
        stocks={itShowcase}
        extras={extras}
        onViewAll={() => jumpFilter({ sector: "Information Technology" })}
      />

      <ShowcaseCarousel
        eyebrow="03 · Swipe Collection"
        title="Healthcare & Consumer Leaders"
        stocks={healthConsumerShowcase}
        extras={extras}
        onViewAll={() => jumpFilter({ sector: "Healthcare" })}
      />

      {/* 7. INTERACTIVE 50-STOCK 2D QUADRANT MAP (Full workbench on desktop!) */}
      <section id="map" className="scroll-mt-24 space-y-4">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--indigo)]">
            04 · Visual Positioning
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
            All 50 Stocks, Mapped in One Glance
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Tap or hover any bubble to inspect dual stages, quality, valuation, and jump straight to its dossier.
          </p>
        </div>

        <QuadrantMap
          stocks={payload.stocks}
          filteredSymbols={filterIdsForMap}
          watchlist={watchlist}
          hydrated={hydrated}
        />
      </section>

      {/* 8. FULL FILTERABLE DIRECTORY */}
      <section id="directory" className="scroll-mt-24 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--text-muted)]">
              05 · Complete Index
            </p>
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Browse All 50 Nifty Stocks
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
              <strong className="text-[var(--text-primary)]">{filtered.length}</strong> / {totalCount}
            </span>
            <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`rounded-full p-1.5 cursor-pointer ${viewMode === "cards" ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]" : "text-[var(--text-muted)]"}`}
                aria-label="Card view"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`rounded-full p-1.5 cursor-pointer ${viewMode === "table" ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]" : "text-[var(--text-muted)]"}`}
                aria-label="Table view"
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Filter toolbar */}
        <div className="surface-card rounded-[4px] p-3 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter ticker, company, or sector..."
                className="w-full rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-input)] py-2 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <select
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
            >
              <option value="ALL">All Sectors ({sectors.length})</option>
              {sectors.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
            >
              <option value="market_cap_cr">Sort: Market Cap</option>
              <option value="rs_6m_vs_nifty_pct">Sort: 6M RS vs Nifty</option>
              <option value="ma30w_pct_diff">Sort: vs 30W MA</option>
              <option value="trailing_pe">Sort: Trailing P/E</option>
              <option value="roe_pct">Sort: ROE %</option>
              <option value="dividend_yield_pct">Sort: Dividend Yield</option>
              <option value="rsi14">Sort: RSI(14)</option>
            </select>

            <button
              type="button"
              onClick={() => setSortDir((d) => (d === "desc" ? "asc" : "desc"))}
              className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 font-mono text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ArrowDownUp className="h-3.5 w-3.5" />
              {sortDir.toUpperCase()}
            </button>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-[4px] px-2.5 py-2 text-xs font-semibold text-[var(--crimson)] hover:bg-[var(--crimson-soft)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
            {LIFECYCLE_STAGES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setLifecycleFilter((p) => (p === st ? "ALL" : st))}
                className={`shrink-0 rounded-full px-2.5 py-1 border font-medium transition-colors cursor-pointer ${
                  lifecycleFilter === st
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 text-[var(--text-secondary)]"
                }`}
              >
                {st}
              </button>
            ))}
            <span className="mx-1 h-4 w-px bg-[var(--border-subtle)] shrink-0" />
            {(["buy", "watch", "pass"] as ThesisBucket[]).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBucketFilter((p) => (p === b ? "ALL" : b))}
                className={`shrink-0 rounded-full px-2.5 py-1 border font-mono text-[10px] font-semibold uppercase transition-colors cursor-pointer ${
                  bucketFilter === b
                    ? "border-[var(--teal)] bg-[var(--teal)] text-[#ffffff]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 text-[var(--text-secondary)]"
                }`}
              >
                {b} ({bucketCounts[b]})
              </button>
            ))}
          </div>
        </div>

        {viewMode === "cards" ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((s) => {
              const ex = extras[s.symbol];
              const info = ratingsBySymbol[s.symbol];
              const z = zoneChipStyle(ex?.valZone ?? null);
              return (
                <Link
                  key={s.symbol}
                  href={`/stock/${s.symbol}`}
                  className="surface-card rounded-[4px] p-4 flex flex-col gap-3 hover:border-[var(--accent)] transition-all group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                          {s.symbol}
                        </span>
                        {z && (
                          <span className="rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold" style={{ backgroundColor: z.bg, color: z.color }}>
                            {z.label}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        {shortCompany(s.company_name)}
                      </p>
                    </div>
                    <MiniConvictionRing score={info?.score ?? null} ratedCount={info?.count ?? 0} />
                  </div>

                  <Sparkline values={ex?.sparkline ?? []} width={180} height={36} className="w-full h-9" />

                  <div className="flex flex-wrap gap-1.5">
                    <LifecycleBadge stage={s.lifecycle_stage} />
                    <WeinsteinBadge stageNumber={s.weinstein_stage_number} />
                  </div>

                  <div className="grid grid-cols-3 gap-2 border-t border-[var(--border-subtle)] pt-2.5 font-mono text-[11px]">
                    <div>
                      <span className="block text-[9px] uppercase text-[var(--text-muted)]">Price</span>
                      <strong className="text-[var(--text-primary)]">{fmtPrice(s.current_price)}</strong>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase text-[var(--text-muted)]">
                        {s.is_financial ? "P/B" : "P/E"}
                      </span>
                      <strong className="text-[var(--text-primary)]">
                        {s.is_financial ? fmtMultiple(s.price_to_book, 2) : fmtMultiple(s.trailing_pe)}
                      </strong>
                    </div>
                    <div className="text-right">
                      <span className="block text-[9px] uppercase text-[var(--text-muted)]">6M RS</span>
                      <strong style={{ color: (s.rs_6m_vs_nifty_pct ?? 0) >= 0 ? "var(--teal)" : "var(--crimson)" }}>
                        {fmtPct(s.rs_6m_vs_nifty_pct, true)}
                      </strong>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="surface-card overflow-hidden rounded-[4px]">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="py-3 pl-4 pr-3">Company</th>
                    <th className="px-3 py-3 text-right">Trend</th>
                    <th className="px-3 py-3 text-right">Price</th>
                    <th className="px-3 py-3">Stage</th>
                    <th className="px-3 py-3">Phase</th>
                    <th className="px-3 py-3 text-right">6M RS</th>
                    <th className="px-3 py-3 text-right">P/E</th>
                    <th className="px-3 py-3 text-right">ROE</th>
                    <th className="px-3 py-3 text-right">RSI</th>
                    <th className="py-3 pl-2 pr-4 text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filtered.map((s) => {
                    const info = ratingsBySymbol[s.symbol];
                    return (
                      <tr key={s.symbol} className="hover:bg-[var(--bg-elevated)]/50 transition-colors">
                        <td className="py-2.5 pl-4 pr-3">
                          <Link href={`/stock/${s.symbol}`} className="group">
                            <span className="font-mono font-bold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                              {s.symbol}
                            </span>
                            <span className="block text-[11px] text-[var(--text-muted)] truncate max-w-[180px]">
                              {shortCompany(s.company_name)}
                            </span>
                          </Link>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <Sparkline values={extras[s.symbol]?.sparkline ?? []} width={58} height={22} className="inline-block w-14 h-5" />
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                          {fmtPrice(s.current_price)}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <WeinsteinBadge stageNumber={s.weinstein_stage_number} />
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-[var(--text-secondary)]">
                          {s.lifecycle_stage}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums" style={{ color: (s.rs_6m_vs_nifty_pct ?? 0) >= 0 ? "var(--teal)" : "var(--crimson)" }}>
                          {fmtPct(s.rs_6m_vs_nifty_pct, true)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                          {fmtMultiple(s.trailing_pe)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                          {fmtPct(s.roe_pct)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                          {s.rsi14?.toFixed(1) ?? "—"}
                        </td>
                        <td className="py-2.5 pl-2 pr-4 text-right font-mono">
                          {info?.score ?? "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* 9. HIGH-CONTRAST TRUST ANCHOR (Local-first guarantee!) */}
      <section
        className="rounded-[4px] border border-[var(--border-subtle)] p-6 sm:p-8 grid gap-6 lg:grid-cols-12 items-center"
        style={{ backgroundColor: "var(--indigo)", color: "#F6F2E9" }}
      >
        <div className="lg:col-span-7 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-white/90">
            <Lock className="h-3 w-3" />
            100% Local-First Research
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold leading-tight text-white">
            Your notes & convictions never leave this device.
          </h2>
          <p className="text-sm text-white/75 max-w-xl leading-relaxed">
            Zero logins, zero slow AI spinners, zero cloud tracking. Every chart runs off 50
            pre-fetched Nifty 50 JSON files generated directly from the official NSE constituent
            list and Yahoo Finance snapshots.
          </p>
        </div>

        <div className="lg:col-span-5 grid grid-cols-2 gap-3 text-xs">
          {[
            { k: "50 Stocks", v: "Official NSE CSV" },
            { k: "Zero API Wait", v: "Static SSG loads" },
            { k: "5Y Val Bands", v: "Quantile math" },
            { k: "10Y Dividends", v: "Real payout data" },
          ].map((item) => (
            <div key={item.k} className="rounded-[4px] bg-white/10 border border-white/15 p-3.5">
              <p className="font-display text-lg font-semibold text-white">{item.k}</p>
              <p className="font-mono text-[10px] text-white/70 mt-0.5">{item.v}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function ShowcaseCarousel({
  eyebrow,
  title,
  stocks,
  extras,
  onViewAll,
}: {
  eyebrow: string;
  title: string;
  stocks: IndexStockSummary[];
  extras: Record<string, StockExtra>;
  onViewAll: () => void;
}) {
  if (stocks.length === 0) return null;
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--text-muted)]">
            {eyebrow}
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
            {title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="text-xs font-semibold text-[var(--indigo)] hover:underline cursor-pointer"
        >
          View all →
        </button>
      </div>

      <div className="no-scrollbar flex gap-3.5 overflow-x-auto pb-2 snap-x snap-mandatory">
        {stocks.map((s) => {
          const ex = extras[s.symbol];
          const z = zoneChipStyle(ex?.valZone ?? null);
          return (
            <Link
              key={s.symbol}
              href={`/stock/${s.symbol}`}
              className="surface-card snap-start shrink-0 w-[235px] sm:w-[255px] rounded-[4px] p-4 flex flex-col justify-between gap-3 hover:border-[var(--accent)] transition-all group"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-mono text-xs font-bold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                    {s.symbol}
                  </span>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    {shortCompany(s.company_name)}
                  </p>
                </div>
                {z && (
                  <span
                    className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold"
                    style={{ backgroundColor: z.bg, color: z.color }}
                  >
                    {z.label}
                  </span>
                )}
              </div>

              <Sparkline values={ex?.sparkline ?? []} width={200} height={42} className="w-full h-10" />

              <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 font-mono text-[11px]">
                <strong className="text-[var(--text-primary)] tabular-nums">
                  {fmtPrice(s.current_price)}
                </strong>
                <span
                  className="font-semibold tabular-nums"
                  style={{ color: (s.rs_6m_vs_nifty_pct ?? 0) >= 0 ? "var(--teal)" : "var(--crimson)" }}
                >
                  {fmtPct(s.rs_6m_vs_nifty_pct, true)} 6M
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
