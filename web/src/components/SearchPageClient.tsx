"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Check, ChevronDown, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import {
  SaveRibbonIcon,
  requestSignUp,
  useAuth,
  useWatchlist,
} from "@/components/AddToListRibbon";
import { CompanyLogo } from "@/components/CompanyLogo";
import { fmtPrice } from "@/lib/format";
import { shortCompanyName } from "@/lib/story";
import { useScrollLock } from "@/lib/useScrollLock";
import type { IndexStockSummary } from "@/lib/types";

type SortKey = "mcap" | "name" | "price" | "pe" | "rs" | "roe" | "dividend";
type SortDir = "desc" | "asc";
type CapBucket = "All" | "mega" | "large" | "mid" | "small";

interface SelectOption<T extends string> {
  key: T;
  label: string;
}

const CAP_OPTIONS: SelectOption<CapBucket>[] = [
  { key: "All", label: "All Caps" },
  { key: "large", label: "Large Cap" },
  { key: "mid", label: "Mid Cap" },
  { key: "small", label: "Small Cap" },
];

const INDEX_OPTIONS: SelectOption<string>[] = [
  { key: "All", label: "All Indices" },
  { key: "NIFTY50", label: "Nifty 50" },
  { key: "NIFTYNEXT50", label: "Next 50" },
  { key: "NIFTY500", label: "Nifty 500" },
];

const STAGE_OPTIONS: SelectOption<string>[] = [
  { key: "All", label: "All Stages" },
  { key: "1", label: "Stage 1 · Base" },
  { key: "2", label: "Stage 2 · Uptrend" },
  { key: "3", label: "Stage 3 · Topping" },
  { key: "4", label: "Stage 4 · Downtrend" },
];

const SORT_OPTIONS: SelectOption<SortKey>[] = [
  { key: "mcap", label: "Market Cap" },
  { key: "name", label: "Alphabet" },
  { key: "pe", label: "P/E" },
  { key: "dividend", label: "Dividend" },
];

function FilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  alignRight = false,
  compact = false,
}: {
  label: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (next: T) => void;
  alignRight?: boolean;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const activeLabel = options.find((o) => o.key === value)?.label ?? value;

  const [isMobileLocked, setIsMobileLocked] = useState(false);

  useEffect(() => {
    setIsMobileLocked(open && typeof window !== "undefined" && window.innerWidth < 640);
  }, [open]);

  useScrollLock(isMobileLocked);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      {!compact && (
        <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
          {label}
        </span>
      )}
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex w-full items-center justify-between gap-2 rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-input)] text-left text-[var(--text-primary)] transition-colors hover:border-[var(--text-secondary)] focus:outline-none focus:ring-1 focus:ring-[var(--border-strong)] cursor-pointer ${
          compact ? "h-8 px-2.5 text-[12px]" : "h-9 px-2.5 text-[12.5px]"
        }`}
      >
        <span className="truncate">{activeLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <>
          {/* Desktop anchored dropdown */}
          <div
            role="listbox"
            aria-label={label}
            className={`hidden sm:block absolute top-full z-40 mt-1.5 min-w-[200px] max-h-64 overflow-y-auto rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1 shadow-[var(--shadow-float)] ${
              alignRight ? "right-0" : "left-0"
            }`}
          >
            {options.map((opt) => {
              const selected = opt.key === value;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(opt.key);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-[4px] px-2.5 py-2 text-left text-[12.5px] transition-colors cursor-pointer ${
                    selected
                      ? "bg-[var(--accent-soft)] font-medium text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--text-primary)]" />}
                </button>
              );
            })}
          </div>

          {/* Mobile centered themed popup rendered in body portal (clears floating bottom pill & locks background scroll) */}
          {typeof document !== "undefined" &&
            createPortal(
              <div
                className="sm:hidden fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px] touch-none overscroll-none"
                onClick={() => setOpen(false)}
              >
                <div
                  role="listbox"
                  aria-label={label}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-xs rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 shadow-[var(--shadow-float)] touch-auto"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5 touch-none">
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                      {label}
                    </span>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label="Close"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="max-h-[52vh] overflow-y-auto overscroll-contain space-y-0.5">
                    {options.map((opt) => {
                      const selected = opt.key === value;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          onClick={() => {
                            onChange(opt.key);
                            setOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-3 rounded-[4px] px-3 py-3 text-left text-[14px] transition-colors cursor-pointer ${
                            selected
                              ? "bg-[var(--accent-soft)] font-medium text-[var(--text-primary)]"
                              : "text-[var(--text-secondary)] active:bg-[var(--bg-elevated)]"
                          }`}
                        >
                          <span className="truncate">{opt.label}</span>
                          {selected && <Check className="h-4 w-4 shrink-0 text-[var(--text-primary)]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>,
              document.body
            )}
        </>
      )}
    </div>
  );
}

function fmtCapCr(val: number | null): string {
  if (val === null || !Number.isFinite(val) || val <= 0) return "—";
  if (val >= 100000) return `₹${(val / 100000).toFixed(2)}L Cr`;
  if (val >= 1000) return `₹${(val / 1000).toFixed(1)}k Cr`;
  return `₹${Math.round(val)} Cr`;
}

function matchesCap(val: number | null, bucket: CapBucket): boolean {
  if (bucket === "All") return true;
  if (val === null || !Number.isFinite(val) || val <= 0) return false;
  if (bucket === "large") return val >= 25000;
  if (bucket === "mid") return val >= 10000 && val < 25000;
  return val < 10000;
}

export function SearchPageClient({ stocks }: { stocks: IndexStockSummary[] }) {
  const { user } = useAuth();
  const { symbols: watchlist, toggle: toggleWatchlist } = useWatchlist();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState("NIFTY500");
  const [selectedCap, setSelectedCap] = useState<CapBucket>("All");
  const [selectedSector, setSelectedSector] = useState("All");
  const [selectedStage, setSelectedStage] = useState("All");
  const [sortBy, setSortBy] = useState<SortKey>("mcap");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [showFilters, setShowFilters] = useState(false);
  const [visibleCount, setVisibleCount] = useState(48);
  const [isRestoring, setIsRestoring] = useState(false);
  const restoredRef = useRef(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Restore filters, sort, loaded count, and exact scroll/card position BEFORE paint
  // so there is zero visible top-to-card jump flash when pressing Back.
  useLayoutEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    try {
      const raw = window.sessionStorage.getItem("scripr_search_state");
      const params = new URLSearchParams(window.location.search);
      const qParam = params.get("q")?.trim() ?? "";
      const indexParam = params.get("index")?.trim().toUpperCase() ?? "";
      if (qParam || indexParam) {
        if (qParam) setQuery(qParam);
        if (indexParam === "NIFTY50" || indexParam === "NIFTYNEXT50" || indexParam === "NIFTY500") {
          setSelectedIndex(indexParam);
        }
        if (params.get("focus") === "1") {
          window.requestAnimationFrame(() => {
            searchInputRef.current?.focus({ preventScroll: true });
          });
        }
        return;
      }
      if (!raw) {
        if (params.get("focus") === "1") {
          window.requestAnimationFrame(() => {
            searchInputRef.current?.focus({ preventScroll: true });
          });
        }
        return;
      }
      if ("scrollRestoration" in window.history) {
        window.history.scrollRestoration = "manual";
      }
      setIsRestoring(true);
      const st = JSON.parse(raw) as {
        query?: string;
        selectedIndex?: string;
        selectedCap?: CapBucket;
        selectedSector?: string;
        selectedStage?: string;
        sortBy?: SortKey;
        sortDir?: SortDir;
        showFilters?: boolean;
        visibleCount?: number;
        symbol?: string;
        scrollY?: number;
      };
      if (typeof st.query === "string") setQuery(st.query);
      if (typeof st.selectedIndex === "string") setSelectedIndex(st.selectedIndex);
      if (typeof st.selectedCap === "string") setSelectedCap(st.selectedCap);
      if (typeof st.selectedSector === "string") setSelectedSector(st.selectedSector);
      if (typeof st.selectedStage === "string") setSelectedStage(st.selectedStage);
      if (typeof st.sortBy === "string") setSortBy(st.sortBy);
      if (st.sortDir === "asc" || st.sortDir === "desc") setSortDir(st.sortDir);
      if (typeof st.showFilters === "boolean") setShowFilters(st.showFilters);
      if (typeof st.visibleCount === "number" && st.visibleCount >= 48) {
        setVisibleCount(st.visibleCount);
      }

      const targetSym = st.symbol;
      const targetY = typeof st.scrollY === "number" ? st.scrollY : 0;
      const finishRestore = () => {
        const card = targetSym
          ? document.querySelector(`[data-search-card="${CSS.escape(targetSym)}"]`)
          : null;
        if (card) {
          card.scrollIntoView({ behavior: "instant" as ScrollBehavior, block: "center" });
        } else if (targetY > 0) {
          window.scrollTo({ top: targetY, behavior: "instant" as ScrollBehavior });
        }
        window.sessionStorage.removeItem("scripr_search_state");
        setIsRestoring(false);
      };

      // Jump immediately before first paint if target already exists; otherwise settle once state flushes.
      if (targetY > 0) {
        window.scrollTo({ top: targetY, behavior: "instant" as ScrollBehavior });
      }
      window.requestAnimationFrame(() => {
        finishRestore();
      });
    } catch {
      setIsRestoring(false);
    }
  }, []);

  const sectorOptions = useMemo<SelectOption<string>[]>(
    () => [
      { key: "All", label: "All Sectors" },
      ...Array.from(new Set(stocks.map((s) => s.nse_industry).filter(Boolean)))
        .sort()
        .map((sec) => ({ key: sec, label: sec })),
    ],
    [stocks]
  );

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (selectedIndex !== "All") n++;
    if (selectedCap !== "All") n++;
    if (selectedSector !== "All") n++;
    if (selectedStage !== "All") n++;
    return n;
  }, [selectedIndex, selectedCap, selectedSector, selectedStage]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = stocks.filter((s) => {
      if (
        selectedIndex !== "All" &&
        selectedIndex !== "NIFTY500" &&
        (s.universe ?? "NIFTY50") !== selectedIndex
      ) {
        return false;
      }
      if (!matchesCap(s.market_cap_cr, selectedCap)) return false;
      if (selectedSector !== "All" && s.nse_industry !== selectedSector) return false;
      if (selectedStage !== "All" && String(s.weinstein_stage_number ?? "") !== selectedStage) {
        return false;
      }
      if (q) {
        const hay = `${s.symbol} ${s.company_name} ${s.nse_industry}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    out.sort((a, b) => {
      if (q) {
        const aExact = a.symbol.toLowerCase().startsWith(q) ? 0 : 1;
        const bExact = b.symbol.toLowerCase().startsWith(q) ? 0 : 1;
        if (aExact !== bExact) return aExact - bExact;
      }
      const dirMul = sortDir === "asc" ? 1 : -1;
      switch (sortBy) {
        case "name":
          return a.company_name.localeCompare(b.company_name) * dirMul;
        case "price":
          return ((a.current_price ?? 0) - (b.current_price ?? 0)) * dirMul;
        case "pe": {
          const aValid = a.trailing_pe !== null && a.trailing_pe > 0;
          const bValid = b.trailing_pe !== null && b.trailing_pe > 0;
          if (!aValid && !bValid) return 0;
          if (!aValid) return 1;
          if (!bValid) return -1;
          return ((a.trailing_pe as number) - (b.trailing_pe as number)) * dirMul;
        }
        case "rs":
          return ((a.rs_6m_vs_nifty_pct ?? -999) - (b.rs_6m_vs_nifty_pct ?? -999)) * dirMul;
        case "roe":
          return ((a.roe_pct ?? -999) - (b.roe_pct ?? -999)) * dirMul;
        case "dividend": {
          const aValid = a.dividend_yield_pct !== null && a.dividend_yield_pct > 0;
          const bValid = b.dividend_yield_pct !== null && b.dividend_yield_pct > 0;
          if (!aValid && !bValid) return 0;
          if (!aValid) return 1;
          if (!bValid) return -1;
          return ((a.dividend_yield_pct as number) - (b.dividend_yield_pct as number)) * dirMul;
        }
        case "mcap":
        default:
          return ((a.market_cap_cr ?? 0) - (b.market_cap_cr ?? 0)) * dirMul;
      }
    });

    return out;
  }, [
    stocks,
    query,
    selectedIndex,
    selectedCap,
    selectedSector,
    selectedStage,
    sortBy,
    sortDir,
  ]);

  const shown = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  function resetAll() {
    setQuery("");
    setSelectedIndex("All");
    setSelectedCap("All");
    setSelectedSector("All");
    setSelectedStage("All");
    setSortBy("mcap");
    setSortDir("desc");
    setVisibleCount(48);
  }

  return (
    <div
      className={`mx-auto w-full max-w-6xl px-4 sm:px-6 pt-8 md:pt-20 pb-24 text-[var(--text-primary)] ${
        isRestoring ? "opacity-0" : "opacity-100 transition-opacity duration-75"
      }`}
    >
      {/* Centered Title & Search Bar — calm open upper space */}
      <header className="mx-auto flex w-full max-w-2xl flex-col items-center justify-center pt-[16svh] sm:pt-[20svh] pb-6 text-center">
        <h1 className="font-display -mt-4 sm:-mt-5 mb-4 sm:mb-5 text-[clamp(44px,10vw,70px)] font-semibold tracking-[-0.045em] leading-[1.0] text-[var(--text-primary)]">
          Search a stock
        </h1>
      </header>

      {/* Main Search Input with inline Filters icon (centered in middle of screen) */}
      <div className="mx-auto flex w-full max-w-2xl items-center pb-3">
        <div className="relative flex-1">
          <Search className="home-search-icon pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4" />
          <input
            ref={searchInputRef}
            type="search"
            role="searchbox"
            name="full-company-search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            data-lpignore="true"
            data-1p-ignore="true"
            data-form-type="other"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleCount(48);
            }}
            placeholder="Search by name, ticker, or sector..."
            aria-label="Search companies"
            className="home-search-input h-11 w-full rounded-[4px] border pl-10 pr-20 text-[14px] transition-colors focus:outline-none focus:border-[var(--text-secondary)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="home-search-clear absolute right-10 top-1/2 -translate-y-1/2 inline-flex h-6 w-6 items-center justify-center rounded-full cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowFilters((p) => !p)}
            aria-expanded={showFilters}
            aria-label="Filters"
            title="Filters"
            className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--bg-canvas)] hover:bg-black/10 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {activeFilterCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[var(--bg-canvas)] px-1 font-mono text-[9px] font-semibold text-[var(--text-primary)]">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* One-line quick index pills: Nifty 50 · Nifty Next 50 · Nifty 500 */}
      <div className={`mx-auto flex w-full max-w-2xl flex-wrap items-center justify-center gap-2 ${showFilters ? "pb-3" : "pb-10 sm:pb-14"}`}>
        {[
          { key: "NIFTY50", label: "Nifty 50" },
          { key: "NIFTYNEXT50", label: "Nifty Next 50" },
          { key: "NIFTY500", label: "Nifty 500" },
        ].map((idxOpt) => {
          const active = selectedIndex === idxOpt.key;
          return (
            <button
              key={idxOpt.key}
              type="button"
              onClick={() => {
                setSelectedIndex(active ? "All" : idxOpt.key);
                setVisibleCount(48);
              }}
              aria-pressed={active}
              className={`rounded-full border px-3.5 py-1.5 text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-canvas)] font-semibold"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              }`}
            >
              {idxOpt.label}
            </button>
          );
        })}
      </div>

      {/* Filters Panel (4 core institutional filters: 2x2 mobile, 4-col desktop) */}
      {showFilters && (
        <div className="mb-10 sm:mb-14 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <FilterSelect
              label="Index"
              value={selectedIndex}
              options={INDEX_OPTIONS}
              onChange={(v) => {
                setSelectedIndex(v);
                setVisibleCount(48);
              }}
            />
            <FilterSelect
              label="Market Cap"
              value={selectedCap}
              options={CAP_OPTIONS}
              onChange={(v) => {
                setSelectedCap(v);
                setVisibleCount(48);
              }}
            />
            <FilterSelect
              label="Sector"
              value={selectedSector}
              options={sectorOptions}
              onChange={(v) => {
                setSelectedSector(v);
                setVisibleCount(48);
              }}
            />
            <FilterSelect
              label="Trend Stage"
              value={selectedStage}
              options={STAGE_OPTIONS}
              onChange={(v) => {
                setSelectedStage(v);
                setVisibleCount(48);
              }}
            />
          </div>
          {(activeFilterCount > 0 || query.trim()) && (
            <div className="mt-3 flex justify-end border-t border-[var(--border-subtle)] pt-2.5">
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset filters</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Results Grid — only shown once the user searches or applies a filter */}
      {query.trim().length > 0 || activeFilterCount > 0 ? (
        shown.length === 0 ? (
          <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-16 text-center text-[13px] text-[var(--text-muted)]">
            No companies match these filters.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {shown.map((stock) => {
            const isSaved = Boolean(user) && watchlist.includes(stock.symbol.toUpperCase());
            return (
              <Link
                key={stock.symbol}
                data-search-card={stock.symbol}
                href={`/stock/${stock.symbol}`}
                prefetch={false}
                onClick={() => {
                  try {
                    window.sessionStorage.setItem(
                      "scripr_search_state",
                      JSON.stringify({
                        query,
                        selectedIndex,
                        selectedCap,
                        selectedSector,
                        selectedStage,
                        sortBy,
                        sortDir,
                        showFilters,
                        visibleCount,
                        symbol: stock.symbol,
                        scrollY: window.scrollY,
                      })
                    );
                  } catch {}
                }}
                className="obsidian-plate pressable group relative flex items-center gap-2.5 rounded-[4px] p-2.5 sm:p-3 pr-10 sm:pr-11 hover:-translate-y-0.5 hover:border-[var(--border-strong)]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <CompanyLogo
                    symbol={stock.symbol}
                    companyName={stock.company_name}
                    size="sm"
                    className="shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-[12px] sm:text-[13px] font-medium text-[var(--text-primary)] leading-tight">
                      {shortCompanyName(stock.company_name)}
                    </div>
                    <div className="mt-0.5 font-mono text-[9.5px] sm:text-[10px] text-[var(--text-muted)] leading-none">
                      {stock.symbol}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!user) {
                      requestSignUp(stock.symbol);
                      return;
                    }
                    toggleWatchlist(stock.symbol);
                  }}
                  aria-pressed={isSaved}
                  aria-label={isSaved ? `Remove ${stock.symbol} from saved` : `Save ${stock.symbol}`}
                  title={isSaved ? "Saved" : "Save"}
                  className={`absolute -top-[1px] right-3 sm:right-3.5 inline-flex items-start justify-center transition-colors cursor-pointer ${
                    isSaved
                      ? "text-[var(--text-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <SaveRibbonIcon filled={isSaved} className="h-[22px] w-[17px]" />
                </button>
              </Link>
            );
          })}
        </div>
        )
      ) : null}

      {/* Load More */}
      {(query.trim().length > 0 || activeFilterCount > 0) && hasMore && (
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => setVisibleCount((n) => n + 48)}
            className="pressable rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-2.5 text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            Show more ({filtered.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </div>
  );
}
