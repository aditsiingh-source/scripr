"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, ChevronDown, Search, X } from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { Sparkline } from "@/components/Sparkline";
import { fmtPrice } from "@/lib/format";
import { shortCompanyName } from "@/lib/story";
import type { StudioStockExtra } from "@/components/StudioHomeClient";
import type { IndexStockSummary, NiftyIndexPayload } from "@/lib/types";

export const FEATURED_SYMBOLS = ["HDFCBANK", "TCS", "RELIANCE"] as const;
export const MORE_SYMBOLS = ["ETERNAL", "TITAN", "BAJFINANCE", "INDIGO", "SUNPHARMA"] as const;

export const STAGE_FILTERS = [
  { key: "All", label: "All Stages" },
  { key: "1", label: "Stage 1 · Base" },
  { key: "2", label: "Stage 2 · Uptrend" },
  { key: "3", label: "Stage 3 · Topping" },
  { key: "4", label: "Stage 4 · Downtrend" },
] as const;

export const PHASE_FILTERS = [
  { key: "All", label: "All Phases" },
  { key: "Startup", label: "Early Builder" },
  { key: "Hyper Growth", label: "Fast Grower" },
  { key: "Operating Leverage", label: "Scaling Profit" },
  { key: "Capital Return", label: "Capital Return" },
  { key: "Decline", label: "Slowing Down" },
] as const;

export interface VariantProps {
  payload: NiftyIndexPayload;
  extras: Record<string, StudioStockExtra>;
  featured: IndexStockSummary[];
  morePicks: IndexStockSummary[];
  stats: {
    stage1: number;
    stage2: number;
    stage3: number;
    stage4: number;
    onSale: number;
    fair: number;
    rich: number;
    nearHigh: number;
  };
  mobileFrame: boolean;
}

export function zoneDot(zone: StudioStockExtra["valZone"]): string {
  switch (zone) {
    case "Cheap":
      return "var(--signal-bull)";
    case "Fair":
      return "var(--signal-info)";
    case "Rich":
      return "var(--signal-warn)";
    case "Expensive":
      return "var(--signal-bear)";
    default:
      return "var(--text-muted)";
  }
}

export function stageDot(stage: number | null): string {
  switch (stage) {
    case 2:
      return "var(--signal-bull)";
    case 1:
      return "var(--signal-info)";
    case 3:
      return "var(--signal-warn)";
    case 4:
      return "var(--signal-bear)";
    default:
      return "var(--text-muted)";
  }
}

export function pct6m(vals: number[]): number | null {
  if (vals.length < 2 || vals[0] <= 0) return null;
  return ((vals[vals.length - 1] - vals[0]) / vals[0]) * 100;
}

export function VariantSearch({
  stocks,
  placeholder = "Search",
  sharp = false,
  className = "",
}: {
  stocks: IndexStockSummary[];
  placeholder?: string;
  sharp?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);

  const hits = useMemo(() => {
    const clean = q.trim().toLowerCase();
    const list = clean
      ? stocks.filter((s) =>
          `${s.symbol} ${s.company_name} ${s.nse_industry}`.toLowerCase().includes(clean)
        )
      : stocks.slice(0, 5);
    return list.slice(0, 6);
  }, [q, stocks]);

  return (
    <div className={`relative ${className}`}>
      <div
        className={`obsidian-plate flex items-center gap-3 px-4 py-3 transition-colors focus-within:border-white/30 ${
          sharp ? "rounded-none" : "rounded-[12px]"
        }`}
      >
        <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
        <input
          type="text"
          value={q}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 160)}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          aria-label="Search Nifty 50"
          className="w-full min-w-0 bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
        {q && (
          <button
            type="button"
            onClick={() => setQ("")}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div
        data-open={open}
        aria-hidden={!open}
        className={`fluid-popover absolute inset-x-0 top-[calc(100%+6px)] z-50 overflow-hidden border border-white/15 bg-[#111113] shadow-2xl ${
          sharp ? "rounded-none" : "rounded-[12px]"
        }`}
      >
        {hits.map((s) => (
          <button
            key={s.symbol}
            type="button"
            onMouseDown={() => router.push(`/stock/${s.symbol}`)}
            className="flex w-full items-center justify-between gap-3 border-b border-white/6 last:border-b-0 px-3.5 py-2.5 text-left hover:bg-white/[0.04] cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <CompanyLogo symbol={s.symbol} companyName={s.company_name} size="sm" />
              <div className="min-w-0">
                <div className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                  {shortCompanyName(s.company_name)}
                </div>
                <div className="font-mono text-[10px] text-[var(--text-muted)]">{s.symbol}</div>
              </div>
            </div>
            <span className="font-mono text-[12px] text-[var(--text-secondary)] tabular-nums shrink-0">
              {fmtPrice(s.current_price)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function VariantDirectory({
  payload,
  extras,
  defaultOpen = false,
  sharp = false,
  mobileFrame = false,
}: {
  payload: NiftyIndexPayload;
  extras: Record<string, StudioStockExtra>;
  defaultOpen?: boolean;
  sharp?: boolean;
  mobileFrame?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [sector, setSector] = useState("All");
  const [stage, setStage] = useState("All");
  const [phase, setPhase] = useState("All");
  const [query, setQuery] = useState("");

  const sectors = useMemo(
    () => Array.from(new Set(payload.stocks.map((s) => s.nse_industry))).sort(),
    [payload.stocks]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return payload.stocks.filter((s) => {
      if (sector !== "All" && s.nse_industry !== sector) return false;
      if (stage !== "All" && String(s.weinstein_stage_number ?? "") !== stage) return false;
      if (phase !== "All" && s.lifecycle_stage !== phase) return false;
      if (!q) return true;
      return `${s.symbol} ${s.company_name} ${s.nse_industry}`.toLowerCase().includes(q);
    });
  }, [payload.stocks, sector, stage, phase, query]);

  const radius = sharp ? "rounded-none" : "rounded-[12px]";

  return (
    <div>
      {!defaultOpen && (
        <div className={`flex ${mobileFrame ? "flex-col items-stretch" : "flex-col sm:flex-row items-stretch sm:items-center"} justify-center gap-2.5`}>
          <button
            type="button"
            onClick={() => setOpen((p) => !p)}
            aria-expanded={open}
            className={`pressable inline-flex items-center justify-center gap-2.5 bg-[var(--accent)] px-5 py-3 text-[13.5px] font-semibold text-[var(--accent-contrast)] cursor-pointer hover:opacity-95 ${radius}`}
          >
            <span>{open ? "Hide all 50 companies" : "All 50 companies"}</span>
            <span className="rounded-full bg-black/12 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums">
              {payload.count}
            </span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
            />
          </button>

          <Link
            href="/compare"
            className={`obsidian-plate pressable inline-flex items-center justify-center gap-2 px-5 py-3 text-[13.5px] font-medium text-[var(--text-primary)] hover:border-white/25 ${radius}`}
          >
            <ArrowLeftRight className="h-4 w-4 text-[var(--text-secondary)]" />
            <span>Compare two stocks</span>
          </Link>
        </div>
      )}

      <div data-open={defaultOpen || open} aria-hidden={!(defaultOpen || open)} className="fluid-collapse">
        <div className="fluid-collapse-inner">
          <div className={`${defaultOpen ? "" : "mt-8 border-t border-white/10 pt-8"} space-y-4 pb-2`}>
            <div className={`flex ${mobileFrame ? "flex-col gap-2.5" : "flex-col sm:flex-row sm:items-center sm:justify-between gap-3"}`}>
              <div className={`relative w-full ${mobileFrame ? "" : "sm:max-w-[260px]"}`}>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search"
                  className={`obsidian-plate w-full py-2 pl-9 pr-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none ${radius}`}
                />
              </div>
              <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                showing <strong className="text-[var(--text-primary)]">{filtered.length}</strong> of {payload.count}
              </span>
            </div>

            <div className={`grid gap-2 ${mobileFrame ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-3"}`}>
              <select
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                aria-label="Filter by sector"
                className={`obsidian-plate px-3 py-2 text-[12.5px] text-[var(--text-primary)] cursor-pointer focus:outline-none ${radius}`}
              >
                <option value="All" className="bg-[#121214]">All Sectors</option>
                {sectors.map((sec) => (
                  <option key={sec} value={sec} className="bg-[#121214]">{sec}</option>
                ))}
              </select>

              <select
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                aria-label="Filter by stage"
                className={`obsidian-plate px-3 py-2 text-[12.5px] text-[var(--text-primary)] cursor-pointer focus:outline-none ${radius}`}
              >
                {STAGE_FILTERS.map((st) => (
                  <option key={st.key} value={st.key} className="bg-[#121214]">{st.label}</option>
                ))}
              </select>

              <select
                value={phase}
                onChange={(e) => setPhase(e.target.value)}
                aria-label="Filter by phase"
                className={`obsidian-plate px-3 py-2 text-[12.5px] text-[var(--text-primary)] cursor-pointer focus:outline-none ${radius}`}
              >
                {PHASE_FILTERS.map((ph) => (
                  <option key={ph.key} value={ph.key} className="bg-[#121214]">{ph.label}</option>
                ))}
              </select>
            </div>

            <div className={`grid gap-2.5 ${mobileFrame ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"}`}>
              {filtered.map((s) => {
                const ex = extras[s.symbol];
                const sp = ex?.sparkline ?? [];
                return (
                  <Link
                    key={s.symbol}
                    href={`/stock/${s.symbol}`}
                    className={`obsidian-plate pressable p-3 flex flex-col justify-between gap-2.5 hover:border-white/22 ${radius}`}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <CompanyLogo symbol={s.symbol} companyName={s.company_name} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate text-[11.5px] font-medium text-[var(--text-primary)]">
                            {shortCompanyName(s.company_name)}
                          </div>
                          <div className="font-mono text-[9.5px] text-[var(--text-muted)]">{s.symbol}</div>
                        </div>
                      </div>
                      <span
                        className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: stageDot(s.weinstein_stage_number) }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-1.5 border-t border-white/8 pt-2">
                      <span className="font-mono text-[11.5px] font-semibold tabular-nums text-[var(--text-primary)]">
                        {fmtPrice(s.current_price)}
                      </span>
                      <div className="h-[16px] w-[42px] shrink-0">
                        <Sparkline
                          values={sp}
                          width={42}
                          height={16}
                          positive={sp.length >= 2 ? sp[sp.length - 1] >= sp[0] : undefined}
                        />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
