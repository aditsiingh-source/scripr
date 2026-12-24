"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { ObsidianVeinBg, getObsidianVariant } from "@/components/ObsidianVeinBg";
import { Sparkline } from "@/components/Sparkline";
import { fmtPrice } from "@/lib/format";
import {
  getSectorArt,
  getStockHookFromSummary,
  shortCompanyName,
} from "@/lib/story";
import type { IndexStockSummary, NiftyIndexPayload } from "@/lib/types";

export interface StudioStockExtra {
  sparkline: number[];
  valZone: "Cheap" | "Fair" | "Rich" | "Expensive" | null;
  hook: string;
  priceTagLabel: string;
  reflectionBody: string;
  reflectionHighlight: string;
  multipleText: string;
  roeText: string;
  rs6mText: string;
}

const FEATURED_SYMBOLS = [
  "HDFCBANK",
  "RELIANCE",
  "ITC",
  "BHARTIARTL",
  "TCS",
] as const;

const FEATURED_ART: Record<(typeof FEATURED_SYMBOLS)[number], string> = {
  HDFCBANK: "/art/statue-finance.jpg",
  TCS: "/art/statue-tech.jpg",
  RELIANCE: "/art/statue-energy.jpg",
  BHARTIARTL: "/art/statue-health.jpg",
  ITC: "/art/statue-consumer.jpg",
};
const MORE_SYMBOLS = [
  "ETERNAL",
  "TITAN",
  "BAJFINANCE",
  "INDIGO",
  "SUNPHARMA",
] as const;
const SEARCH_SUGGESTIONS = ["HDFCBANK", "TCS", "RELIANCE", "TITAN", "INFY"];

const STAGE_FILTERS = [
  { key: "All", label: "All Stages" },
  { key: "1", label: "Stage 1 · Base" },
  { key: "2", label: "Stage 2 · Uptrend" },
  { key: "3", label: "Stage 3 · Topping" },
  { key: "4", label: "Stage 4 · Downtrend" },
] as const;

const PHASE_FILTERS = [
  { key: "All", label: "All Phases" },
  { key: "Startup", label: "Early Builder" },
  { key: "Hyper Growth", label: "Fast Grower" },
  { key: "Operating Leverage", label: "Scaling Profit" },
  { key: "Capital Return", label: "Capital Return" },
  { key: "Decline", label: "Slowing Down" },
] as const;

type SignalTone = "bull" | "info" | "warn" | "bear" | "muted";

function getTrendMoodFromStage(stageNumber: number | null): {
  label: string;
  tone: SignalTone;
} {
  switch (stageNumber) {
    case 2:
      return { label: "Rising Uptrend", tone: "bull" };
    case 1:
      return { label: "Building a Base", tone: "info" };
    case 3:
      return { label: "Losing Steam", tone: "warn" };
    case 4:
      return { label: "Downtrend", tone: "bear" };
    default:
      return { label: "Quiet History", tone: "muted" };
  }
}

function getZoneTone(zone: StudioStockExtra["valZone"]): SignalTone {
  switch (zone) {
    case "Cheap":
      return "bull";
    case "Fair":
      return "info";
    case "Rich":
      return "warn";
    case "Expensive":
      return "bear";
    default:
      return "muted";
  }
}

function toneColorVar(tone: SignalTone): string {
  switch (tone) {
    case "bull":
      return "var(--signal-bull)";
    case "info":
      return "var(--signal-info)";
    case "warn":
      return "var(--signal-warn)";
    case "bear":
      return "var(--signal-bear)";
    default:
      return "var(--text-muted)";
  }
}

function tonePillClass(tone: SignalTone): string {
  switch (tone) {
    case "bull":
      return "bg-[color-mix(in_srgb,var(--signal-bull)_10%,transparent)] text-[var(--signal-bull)] border-[color-mix(in_srgb,var(--signal-bull)_22%,transparent)]";
    case "info":
      return "bg-[color-mix(in_srgb,var(--signal-info)_10%,transparent)] text-[var(--signal-info)] border-[color-mix(in_srgb,var(--signal-info)_22%,transparent)]";
    case "warn":
      return "bg-[color-mix(in_srgb,var(--signal-warn)_10%,transparent)] text-[var(--signal-warn)] border-[color-mix(in_srgb,var(--signal-warn)_22%,transparent)]";
    case "bear":
      return "bg-[color-mix(in_srgb,var(--signal-bear)_10%,transparent)] text-[var(--signal-bear)] border-[color-mix(in_srgb,var(--signal-bear)_22%,transparent)]";
    default:
      return "bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)]";
  }
}

function getSparklineDirection(values: number[]): boolean | undefined {
  if (values.length < 2) return undefined;
  return values[values.length - 1] >= values[0];
}

function getPctChange(values: number[]): number | null {
  if (values.length < 2 || values[0] <= 0) return null;
  return ((values[values.length - 1] - values[0]) / values[0]) * 100;
}

interface FilterOption {
  key: string;
  label: string;
}

function FilterMenu({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  options: readonly FilterOption[];
  onChange: (key: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;

    const updatePos = () => {
      const rect = wrapRef.current?.getBoundingClientRect();
      if (!rect) return;
      const maxLeft = Math.max(12, window.innerWidth - 262);
      setPopoverPos({
        top: rect.bottom + 8,
        left: Math.min(rect.left, maxLeft),
      });
    };
    updatePos();

    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (wrapRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", updatePos);
    window.addEventListener("scroll", updatePos, { passive: true });
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos);
    };
  }, [open]);

  const active = value !== "All";
  const selectedLabel = options.find((o) => o.key === value)?.label ?? label;
  const triggerText = active ? selectedLabel : label;

  return (
    <div ref={wrapRef} className="relative min-w-0 flex-1 sm:flex-none">
      <button
        type="button"
        tabIndex={disabled ? -1 : 0}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`pressable flex w-full sm:w-auto sm:min-w-[132px] items-center justify-between gap-1.5 rounded-[10px] border px-3 py-2 text-[12.5px] font-medium cursor-pointer ${
          active
            ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
            : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
        }`}
      >
        <span className="truncate">{triggerText}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 opacity-70 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open &&
        mounted &&
        createPortal(
          <>
            {/* Mobile backdrop */}
            <div
              className="sm:hidden fixed inset-0 z-[90] bg-[var(--modal-scrim)] backdrop-blur-[4px]"
              onClick={() => setOpen(false)}
            />
            {/* Mobile bottom-sheet / Desktop viewport-anchored popover (immune to parent overflow/transform) */}
            <div
              ref={menuRef}
              role="listbox"
              aria-label={label}
              style={
                popoverPos
                  ? {
                      ["--pop-top" as string]: `${popoverPos.top}px`,
                      ["--pop-left" as string]: `${popoverPos.left}px`,
                    }
                  : undefined
              }
              className="fixed inset-x-0 bottom-0 z-[100] max-h-[70svh] overflow-hidden rounded-t-[20px] border-t border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] sm:inset-x-auto sm:bottom-auto sm:top-[var(--pop-top)] sm:left-[var(--pop-left)] sm:w-[250px] sm:max-h-[320px] sm:rounded-[12px] sm:border sm:border-[var(--border-strong)]"
            >
              {/* Mobile sheet handle + header */}
              <div className="sm:hidden flex flex-col items-center border-b border-[var(--border-subtle)] px-4 pt-2.5 pb-3">
                <div className="mb-2.5 h-1 w-9 rounded-full bg-[var(--border-strong)]" />
                <div className="flex w-full items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    {label}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close"
                    className="rounded-full p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="overflow-y-auto max-h-[56svh] sm:max-h-[300px] p-1.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-1.5">
                {options.map((opt) => {
                  const isSelected = opt.key === value;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(opt.key);
                        setOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-[9px] px-3.5 py-2.5 sm:py-2 text-left text-[14px] sm:text-[12.5px] cursor-pointer ${
                        isSelected
                          ? "bg-[var(--accent-soft)] font-medium text-[var(--text-primary)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && <Check className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-[var(--text-primary)]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </>,
          document.body
        )}
    </div>
  );
}

export function StudioHomeClient({
  payload,
  extras,
}: {
  payload: NiftyIndexPayload;
  extras: Record<string, StudioStockExtra>;
}) {
  const router = useRouter();

  // Spotlight search state
  const [heroQuery, setHeroQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Poster carousel state (01 / 05)
  const posterRailRef = useRef<HTMLDivElement>(null);
  const [posterActive, setPosterActive] = useState(0);
  const [posterCanLeft, setPosterCanLeft] = useState(false);
  const [posterCanRight, setPosterCanRight] = useState(true);

  // Shuffled 50-stock marquee order (deterministic SSR default, shuffled once on client mount)
  const [marqueeStocks, setMarqueeStocks] = useState<IndexStockSummary[]>(
    () => payload.stocks
  );

  useEffect(() => {
    const arr = [...payload.stocks];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    setMarqueeStocks(arr);
  }, [payload.stocks]);

  // Inline All-50 directory state (Sector · Stage · Phase)
  const [galleryOpen, setGalleryOpen] = useState(false);

  // Restore expanded directory & exact scroll position on browser Back
  useEffect(() => {
    try {
      if (sessionStorage.getItem("scripr_gallery_open") === "1") {
        setGalleryOpen(true);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!galleryOpen) return;
    try {
      const lastSym = sessionStorage.getItem("scripr_last_stock");
      const savedScroll = Number(sessionStorage.getItem("scripr_home_scroll_y") || "0");
      if (!lastSym && savedScroll <= 0) return;

      // Poll briefly until the 100-card grid has actually rendered its full height
      let attempts = 0;
      const timer = setInterval(() => {
        attempts += 1;
        if (lastSym) {
          const el = document.querySelector(`[data-stock-card="${lastSym}"]`);
          if (el) {
            el.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
            sessionStorage.removeItem("scripr_last_stock");
            sessionStorage.removeItem("scripr_home_scroll_y");
            clearInterval(timer);
            return;
          }
        }
        if (savedScroll > 0 && document.documentElement.scrollHeight >= savedScroll + 200) {
          window.scrollTo({ top: savedScroll, behavior: "instant" as ScrollBehavior });
          sessionStorage.removeItem("scripr_last_stock");
          sessionStorage.removeItem("scripr_home_scroll_y");
          clearInterval(timer);
          return;
        }
        if (attempts >= 20) clearInterval(timer);
      }, 50);
      return () => clearInterval(timer);
    } catch {}
  }, [galleryOpen]);

  useEffect(() => {
    try {
      sessionStorage.setItem("scripr_gallery_open", galleryOpen ? "1" : "0");
    } catch {}
  }, [galleryOpen]);
  const [selectedSector, setSelectedSector] = useState<string>("All");
  const [selectedStage, setSelectedStage] = useState<string>("All");
  const [selectedPhase, setSelectedPhase] = useState<string>("All");
  const [selectedIndex, setSelectedIndex] = useState<string>("All");
  const [galleryQuery, setGalleryQuery] = useState("");

  useEffect(() => {
    const el = posterRailRef.current;
    if (!el) return;
    const total = FEATURED_SYMBOLS.length;
    const sync = () => {
      const stride = Math.max(240, el.scrollWidth / total);
      setPosterActive(Math.min(total - 1, Math.max(0, Math.round(el.scrollLeft / stride))));
      setPosterCanLeft(el.scrollLeft > 4);
      setPosterCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    };
    sync();
    el.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      el.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);

  function scrollPosterRail(dir: -1 | 1) {
    posterRailRef.current?.scrollBy({ left: dir * 360, behavior: "smooth" });
  }

  function jumpToPoster(idx: number) {
    const el = posterRailRef.current;
    if (!el) return;
    const child = el.children[idx] as HTMLElement | undefined;
    child?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    setPosterActive(idx);
  }

  const stockMap = useMemo(() => {
    const map = new Map<string, IndexStockSummary>();
    for (const s of payload.stocks) map.set(s.symbol, s);
    return map;
  }, [payload.stocks]);

  const sectors = useMemo(
    () => Array.from(new Set(payload.stocks.map((s) => s.nse_industry))).sort(),
    [payload.stocks]
  );

  const searchResults = useMemo(() => {
    const q = heroQuery.trim().toLowerCase();
    if (!q) {
      return SEARCH_SUGGESTIONS.map((sym) => stockMap.get(sym)).filter(
        (s): s is IndexStockSummary => Boolean(s)
      );
    }
    return payload.stocks
      .filter((s) =>
        `${s.symbol} ${s.company_name} ${s.nse_industry}`.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const aExact = a.symbol.toLowerCase().startsWith(q) ? 0 : 1;
        const bExact = b.symbol.toLowerCase().startsWith(q) ? 0 : 1;
        if (aExact !== bExact) return aExact - bExact;
        return (b.market_cap_cr ?? 0) - (a.market_cap_cr ?? 0);
      })
      .slice(0, 7);
  }, [heroQuery, payload.stocks, stockMap]);

  useEffect(() => {
    setActiveIndex(0);
  }, [heroQuery]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  function navigateToStock(symbol: string) {
    setSearchFocused(false);
    setHeroQuery("");
    router.push(`/stock/${symbol}`);
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!searchFocused) setSearchFocused(true);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) =>
        searchResults.length ? (prev + 1) % searchResults.length : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        searchResults.length
          ? (prev - 1 + searchResults.length) % searchResults.length
          : 0
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = searchResults[activeIndex] ?? searchResults[0];
      if (target) navigateToStock(target.symbol);
    } else if (e.key === "Escape") {
      setSearchFocused(false);
      inputRef.current?.blur();
    }
  }

  const featured = useMemo(
    () =>
      FEATURED_SYMBOLS.map((sym) => {
        const stock = stockMap.get(sym);
        if (!stock) return null;
        return {
          stock,
          extra: extras[sym] ?? {
            sparkline: [],
            valZone: null,
            hook: getStockHookFromSummary(stock),
            priceTagLabel: "Fairly Priced",
            reflectionBody: "",
            reflectionHighlight: "",
            multipleText: "—",
            roeText: "—",
            rs6mText: "—",
          },
          art: FEATURED_ART[sym] ?? getSectorArt(stock.nse_industry),
        };
      }).filter((x): x is NonNullable<typeof x> => x !== null),
    [stockMap, extras]
  );

  const morePicks = useMemo(
    () =>
      MORE_SYMBOLS.map((sym) => stockMap.get(sym)).filter(
        (s): s is IndexStockSummary => Boolean(s)
      ),
    [stockMap]
  );

  const galleryStocks = useMemo(() => {
    const q = galleryQuery.trim().toLowerCase();
    return payload.stocks.filter((s) => {
      if (selectedSector !== "All" && s.nse_industry !== selectedSector) {
        return false;
      }
      if (
        selectedStage !== "All" &&
        String(s.weinstein_stage_number ?? "") !== selectedStage
      ) {
        return false;
      }
      if (selectedIndex !== "All" && (s.universe ?? "NIFTY50") !== selectedIndex) {
        return false;
      }
      if (selectedPhase !== "All" && s.lifecycle_stage !== selectedPhase) {
        return false;
      }
      if (!q) return true;
      return `${s.symbol} ${s.company_name} ${s.nse_industry}`
        .toLowerCase()
        .includes(q);
    });
  }, [payload.stocks, selectedSector, selectedStage, selectedPhase, selectedIndex, galleryQuery]);

  return (
    <div className="w-full overflow-x-clip bg-transparent text-[var(--text-primary)]">
      {/* ─── SECTION 1: CINEMA POSTER HERO (Dual Dark Obsidian ↔ White Porcelain Gallery) ─── */}
      <section className={`hero-gallery obsidian-spotlight relative flex min-h-[78svh] sm:min-h-[86svh] w-full flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 pt-16 pb-12 sm:px-6 sm:pt-24 sm:pb-20 ${searchFocused ? "z-50" : "z-20"}`}>
        {/* Asymmetric volcanic obsidian formations emerging from left & right edges */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden select-none"
        >
          {/* Left obsidian cliff — Dark mode PNG */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/art/obsidian-side-left.png"
            alt=""
            loading="eager"
            decoding="sync"
            className="hero-cliff-dark absolute left-0 top-1/2 -translate-y-1/2 h-[78%] sm:h-[94%] w-auto max-w-none opacity-[0.82] sm:opacity-[0.95]"
          />
          {/* Right obsidian cliff — Dark mode PNG */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/art/obsidian-side-right.png"
            alt=""
            loading="eager"
            decoding="sync"
            className="hero-cliff-dark absolute right-0 top-1/2 -translate-y-1/2 h-[78%] sm:h-[94%] w-auto max-w-none opacity-[0.82] sm:opacity-[0.95]"
          />
          {/* Left white obsidian cliff — Exact 1:1 RGBA alpha match */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/art/obsidian-side-left-light.png"
            alt=""
            loading="eager"
            decoding="sync"
            className="hero-cliff-light absolute left-0 top-1/2 -translate-y-1/2 h-[78%] sm:h-[94%] w-auto max-w-none opacity-[0.88] sm:opacity-[0.95]"
          />
          {/* Right white obsidian cliff — Exact 1:1 RGBA alpha match */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/art/obsidian-side-right-light.png"
            alt=""
            loading="eager"
            decoding="sync"
            className="hero-cliff-light absolute right-0 top-1/2 -translate-y-1/2 h-[78%] sm:h-[94%] w-auto max-w-none opacity-[0.88] sm:opacity-[0.95]"
          />
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-[920px] flex-col items-center text-center">
          {/* Metallic flagship headline + subheader grouped above The Thinker */}
          <h1 className="font-display hero-tight relative z-20 text-center text-[clamp(50px,9.4vw,112px)] font-semibold tracking-[-0.06em] leading-[1.0]">
            <span className="hero-chrome-primary block">scripr.in</span>
          </h1>
          <p className="relative z-20 mt-2 sm:mt-2.5 max-w-[320px] sm:max-w-none text-balance text-center font-sans text-[15px] sm:text-[20px] font-normal tracking-[0.01em] text-[var(--text-secondary)]">
            A stock screener that doesn&apos;t throw numbers at you.
          </p>

          {/* Seamless dark bronze The Thinker statue filling the hero center */}
          <div
            aria-hidden="true"
            className="pointer-events-none relative mx-auto mt-1 sm:mt-2 w-full max-w-[330px] sm:max-w-[540px] lg:max-w-[610px] select-none"
          >
            <div className="relative aspect-[16/9] w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/art/the-thinker.png"
                alt="The Thinker statue"
                loading="eager"
                decoding="sync"
                className="hero-thinker-dark h-full w-full object-contain object-center"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/art/the-thinker-light.png"
                alt="The Thinker statue"
                loading="eager"
                decoding="sync"
                className="hero-thinker-light h-full w-full object-contain object-center"
              />
            </div>
          </div>

          {/* Centered borderless compact Search */}
          <div
            ref={searchBoxRef}
            className="relative z-30 mx-auto mt-7 sm:mt-9 w-full max-w-[340px] sm:max-w-[380px] text-left"
          >
            <div
              className={`group flex items-center gap-3 rounded-[12px] border bg-[var(--bg-surface)] px-4 py-3.5 ${
                searchFocused
                  ? "border-[var(--border-strong)]"
                  : "border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
              }`}
            >
              <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-colors group-focus-within:text-[var(--text-primary)]" />
              <input
                ref={inputRef}
                type="text"
                value={heroQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setHeroQuery(e.target.value);
                  setSearchFocused(true);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search from Nifty 100"
                aria-label="Search any Nifty 100 company"
                className="w-full min-w-0 bg-transparent text-[14.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              {heroQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setHeroQuery("");
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="shrink-0 rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex shrink-0 items-center rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                  ⌘K
                </kbd>
              )}
            </div>

            {/* Fluid spring autocomplete popover */}
            <div
              role="listbox"
              aria-label="Company search results"
              aria-hidden={!searchFocused}
              data-open={searchFocused}
              className="fluid-popover absolute inset-x-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)]"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  {heroQuery.trim()
                    ? `${searchResults.length} match${searchResults.length === 1 ? "" : "es"}`
                    : "popular"}
                </span>
                <span className="hidden sm:inline font-mono text-[10px] text-[var(--text-muted)]">
                  ↑↓ · Enter
                </span>
              </div>

              {searchResults.length === 0 ? (
                <div className="px-5 py-7 text-center text-[13.5px] text-[var(--text-secondary)]">
                  No match for{" "}
                  <span className="font-medium text-[var(--text-primary)]">
                    &ldquo;{heroQuery}&rdquo;
                  </span>
                  .
                </div>
              ) : (
                <ul className="max-h-[268px] sm:max-h-[300px] divide-y divide-[var(--border-subtle)] overflow-y-auto">
                  {searchResults.map((s, idx) => {
                    const mood = getTrendMoodFromStage(s.weinstein_stage_number);
                    const isActive = idx === activeIndex;
                    return (
                      <li key={s.symbol}>
                        <button
                          type="button"
                          tabIndex={searchFocused ? 0 : -1}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => navigateToStock(s.symbol)}
                          className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                            isActive
                              ? "bg-[var(--bg-elevated)]"
                              : "hover:bg-[var(--bg-elevated)]/60"
                          }`}
                        >
                          <CompanyLogo
                            symbol={s.symbol}
                            companyName={s.company_name}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline gap-2">
                              <span className="font-mono text-[12.5px] font-semibold text-[var(--text-primary)]">
                                {s.symbol}
                              </span>
                              <span className="truncate text-[12.5px] text-[var(--text-secondary)]">
                                {shortCompanyName(s.company_name)}
                              </span>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="text-[11px] text-[var(--text-muted)]">
                              Read Data →
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ─── SECTION 2: TALL 4:5 BRONZE STATUE POSTERS ─── */}
      <div className="mx-auto w-full max-w-[1140px] px-4 sm:px-6 lg:px-8 pb-20 sm:pb-28">
        <section className="border-t border-[var(--border-subtle)] pt-12 sm:pt-20 pb-14 sm:pb-20">
          <div className="mb-6 flex items-end justify-between gap-4 sm:mb-10">
            <div>
              <h2 className="font-display text-[22px] sm:text-[32px] font-semibold tracking-[-0.04em] text-[var(--text-primary)]">
                start with any company.
              </h2>
              <p className="mt-1 text-[13px] sm:text-[15px] text-[var(--text-secondary)]">
                Read deeply. Decide calmly.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="hidden sm:flex items-center gap-1.5">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--text-muted)] mr-1">
                  scroll
                </span>
                <button
                  type="button"
                  onClick={() => scrollPosterRail(-1)}
                  disabled={!posterCanLeft}
                  aria-label="Scroll featured posters left"
                  className="pressable inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] disabled:opacity-25 cursor-pointer disabled:cursor-default hover:border-white/25"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollPosterRail(1)}
                  disabled={!posterCanRight}
                  aria-label="Scroll featured posters right"
                  className="pressable inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] disabled:opacity-25 cursor-pointer disabled:cursor-default hover:border-white/25"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Swipeable 5-poster bronze statue gallery rail */}
          <div className="relative">
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 -right-4 sm:right-0 z-10 w-10 sm:w-14 bg-gradient-to-l from-[var(--bg-canvas)] to-transparent transition-opacity ${
                posterCanRight ? "opacity-100" : "opacity-0"
              }`}
            />
            <div
              ref={posterRailRef}
              className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:gap-5 sm:px-0 sm:scroll-px-0"
            >
              {featured.map(({ stock, extra, art }) => {
                const ret = getPctChange(extra.sparkline);
                const up = getSparklineDirection(extra.sparkline);
                return (
                  <Link
                    key={stock.symbol}
                    href={`/stock/${stock.symbol}`}
                    className="obsidian-plate pressable group relative flex w-[78vw] max-w-[310px] shrink-0 snap-center sm:snap-start flex-col justify-between overflow-hidden rounded-[20px] aspect-[4/5] p-5 sm:w-[340px] sm:max-w-none hover:border-white/25"
                  >
                    {/* Dual-theme Obsidian & Gold background (unique pattern per card) */}
                    <ObsidianVeinBg variant={getObsidianVariant(stock.symbol)} />

                    <div className="relative z-10 flex items-center justify-start">
                      <CompanyLogo
                        symbol={stock.symbol}
                        companyName={stock.company_name}
                        size={
                          stock.symbol === "BHARTIARTL" || stock.symbol === "ITC"
                            ? "md"
                            : "lg"
                        }
                      />
                    </div>

                    <div className="relative z-10 space-y-2.5">
                      <div>
                        <h3 className="font-display text-[22px] sm:text-[25px] font-semibold tracking-[-0.03em] leading-tight text-white">
                          {shortCompanyName(stock.company_name)}
                        </h3>
                        <p className="mt-1 font-reader italic line-clamp-2 text-[13px] sm:text-[13.5px] leading-snug text-zinc-300">
                          {extra.hook}
                        </p>
                      </div>

                      <div className="flex items-end justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
                        <div>
                          <div className="font-mono text-[15.5px] font-semibold tabular-nums text-white">
                            {fmtPrice(stock.current_price)}
                          </div>
                          {ret !== null && (
                            <div
                              className="font-mono text-[10px] tabular-nums"
                              style={{
                                color: ret >= 0 ? "var(--signal-bull)" : "var(--signal-bear)",
                              }}
                            >
                              {ret >= 0 ? "+" : ""}
                              {ret.toFixed(1)}% · 6m
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col items-end gap-1.5">
                          <div className="h-[20px] w-[58px]">
                            <Sparkline
                              values={extra.sparkline}
                              width={58}
                              height={20}
                              positive={up}
                              className="h-full w-full"
                            />
                          </div>
                          <span className="read-data-pill inline-flex items-center rounded-full border px-3 py-1 text-[10.5px] font-medium">
                            Read Data
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Mobile pagination pill dots (theme-aware contrast) */}
          <div className="mt-3.5 flex items-center justify-center gap-2 sm:hidden">
            {featured.map(({ stock }, idx) => (
              <button
                key={stock.symbol}
                type="button"
                onClick={() => jumpToPoster(idx)}
                aria-label={`View ${stock.symbol}`}
                style={{
                  backgroundColor:
                    idx === posterActive ? "var(--dot-active)" : "var(--dot-inactive)",
                }}
                className={`h-1.5 rounded-full transition-[width] duration-200 cursor-pointer ${
                  idx === posterActive ? "w-6" : "w-1.5"
                }`}
              />
            ))}
          </div>

          {/* Auto-sliding random 50-stock strip (no title, no dot, no scroll buttons) */}
          <div className="marquee-wrap relative mt-12 sm:mt-16 overflow-hidden -mx-4 px-4 sm:mx-0 sm:px-0">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 sm:w-16 bg-gradient-to-r from-[var(--bg-canvas)] to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 sm:w-16 bg-gradient-to-l from-[var(--bg-canvas)] to-transparent"
            />

            <div className="marquee-track py-1">
              {[...marqueeStocks, ...marqueeStocks].map((stock, idx) => {
                const extra = extras[stock.symbol];
                const spark = extra?.sparkline ?? [];
                const pct = getPctChange(spark);
                const isDup = idx >= marqueeStocks.length;
                return (
                  <Link
                    key={`${stock.symbol}-${idx}`}
                    href={`/stock/${stock.symbol}`}
                    tabIndex={isDup ? -1 : 0}
                    aria-hidden={isDup ? true : undefined}
                    className="obsidian-plate group flex w-[216px] shrink-0 flex-col justify-between gap-3 rounded-[14px] border p-3.5 hover:-translate-y-0.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CompanyLogo
                        symbol={stock.symbol}
                        companyName={stock.company_name}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="font-mono text-[10.5px] font-semibold text-[var(--text-primary)] truncate">
                          {stock.symbol}
                        </div>
                        <div className="truncate text-[10px] text-[var(--text-muted)]">
                          {stock.nse_industry}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-end justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5">
                      <div>
                        <div className="font-mono text-[12px] font-semibold tabular-nums text-[var(--text-primary)]">
                          {fmtPrice(stock.current_price)}
                        </div>
                        {pct !== null && (
                          <div
                            className="font-mono text-[10px] tabular-nums"
                            style={{
                              color: pct >= 0 ? "var(--signal-bull)" : "var(--signal-bear)",
                            }}
                          >
                            {pct >= 0 ? "+" : ""}
                            {pct.toFixed(1)}% · 6m
                          </div>
                        )}
                      </div>
                      <div className="h-[20px] w-[54px] shrink-0">
                        <Sparkline
                          values={spark}
                          width={54}
                          height={20}
                          positive={getSparklineDirection(spark)}
                        />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* ─── SECTION 3: INLINE ALL-50 DIRECTORY (Sector · Stage · Phase) ─── */}
        <section id="all-50" className="scroll-mt-20 border-t border-[var(--border-subtle)] pt-12 sm:pt-16">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setGalleryOpen((prev) => !prev)}
              aria-expanded={galleryOpen}
              aria-controls="inline-all-50-directory"
              className="pressable inline-flex items-center justify-center gap-2.5 rounded-[12px] bg-[var(--accent)] px-6 py-3.5 sm:py-3 text-[14px] font-semibold text-[var(--accent-contrast)] shadow-[0_12px_32px_-12px_rgba(255,255,255,0.3)] hover:-translate-y-0.5 hover:opacity-95 cursor-pointer"
            >
              <span>
                {galleryOpen ? `Hide all ${payload.stocks.length} companies` : `All ${payload.stocks.length} companies`}
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-300 ${
                  galleryOpen ? "rotate-180" : ""
                }`}
              />
            </button>
          </div>

          <div
            id="inline-all-50-directory"
            aria-hidden={!galleryOpen}
            data-open={galleryOpen}
            className="fluid-collapse"
          >
            <div className="fluid-collapse-inner">
              <div className="mt-8 space-y-3 border-t border-[var(--border-subtle)] pt-6 pb-2">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative w-full sm:max-w-[260px]">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      type="text"
                      tabIndex={galleryOpen ? 0 : -1}
                      value={galleryQuery}
                      onChange={(e) => setGalleryQuery(e.target.value)}
                      placeholder="Search"
                      aria-label="Filter Nifty 100 directory"
                      className="obsidian-plate w-full rounded-[10px] py-2.5 pl-9 pr-8 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-white/25 focus:outline-none"
                    />
                    {galleryQuery && (
                      <button
                        type="button"
                        tabIndex={galleryOpen ? 0 : -1}
                        onClick={() => setGalleryQuery("")}
                        aria-label="Clear filter"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Single sleek row of custom obsidian filter pills */}
                  <div className="flex items-center gap-2">
                    <FilterMenu
                      label="Index"
                      value={selectedIndex}
                      disabled={!galleryOpen}
                      onChange={setSelectedIndex}
                      options={[
                        { key: "All", label: "Nifty 100" },
                        { key: "NIFTY50", label: "Nifty 50" },
                        { key: "NIFTYNEXT50", label: "Nifty Next 50" },
                      ]}
                    />
                    <FilterMenu
                      label="Sector"
                      value={selectedSector}
                      disabled={!galleryOpen}
                      onChange={setSelectedSector}
                      options={[
                        { key: "All", label: "All Sectors" },
                        ...sectors.map((sec) => ({ key: sec, label: sec })),
                      ]}
                    />
                    <FilterMenu
                      label="Stage"
                      value={selectedStage}
                      disabled={!galleryOpen}
                      onChange={setSelectedStage}
                      options={STAGE_FILTERS}
                    />
                    <FilterMenu
                      label="Phase"
                      value={selectedPhase}
                      disabled={!galleryOpen}
                      onChange={setSelectedPhase}
                      options={PHASE_FILTERS}
                    />
                  </div>
                </div>

                {(selectedSector !== "All" ||
                  selectedStage !== "All" ||
                  selectedPhase !== "All" ||
                  selectedIndex !== "All" ||
                  galleryQuery.trim() !== "") && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      tabIndex={galleryOpen ? 0 : -1}
                      onClick={() => {
                        setSelectedSector("All");
                        setSelectedStage("All");
                        setSelectedPhase("All");
                        setSelectedIndex("All");
                        setGalleryQuery("");
                      }}
                      className="pressable font-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      Clear all filters
                    </button>
                  </div>
                )}

                {galleryStocks.length === 0 ? (
                  <div className="obsidian-plate rounded-[14px] px-6 py-12 text-center text-[14px] text-[var(--text-secondary)]">
                    No companies match this filter.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 md:grid-cols-3 xl:grid-cols-4">
                    {galleryStocks.map((stock, idx) => {
                      const extra = extras[stock.symbol];
                      const spark = extra?.sparkline ?? [];

                      return (
                        <Link
                          key={stock.symbol}
                          data-stock-card={stock.symbol}
                          href={`/stock/${stock.symbol}`}
                          onClick={() => {
                            try {
                              sessionStorage.setItem("scripr_gallery_open", "1");
                              sessionStorage.setItem("scripr_last_stock", stock.symbol);
                              sessionStorage.setItem("scripr_home_scroll_y", String(window.scrollY));
                            } catch {}
                          }}
                          tabIndex={galleryOpen ? 0 : -1}
                          style={
                            galleryOpen
                              ? { animationDelay: `${Math.min(idx, 11) * 22}ms` }
                              : undefined
                          }
                          className={`obsidian-plate pressable group flex flex-col justify-between gap-2.5 sm:gap-3.5 rounded-[12px] sm:rounded-[14px] p-3 sm:p-4 hover:-translate-y-0.5 hover:border-white/22 ${
                            galleryOpen ? "card-cascade" : ""
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                            <CompanyLogo
                              symbol={stock.symbol}
                              companyName={stock.company_name}
                              size="sm"
                              className="sm:h-10 sm:w-10"
                            />
                            <div className="min-w-0">
                              <div className="truncate text-[11.5px] sm:text-[13.5px] font-medium text-[var(--text-primary)]">
                                {shortCompanyName(stock.company_name)}
                              </div>
                              <div className="font-mono text-[9.5px] sm:text-[10.5px] text-[var(--text-muted)]">
                                {stock.symbol}
                              </div>
                            </div>
                          </div>

                          <div className="border-t border-white/8 pt-2.5 sm:pt-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-mono text-[12.5px] sm:text-[13.5px] font-semibold tabular-nums text-[var(--text-primary)]">
                                {fmtPrice(stock.current_price)}
                              </div>
                              <div className="h-[20px] w-[52px] sm:h-[26px] sm:w-[72px] shrink-0">
                                <Sparkline
                                  values={spark}
                                  width={72}
                                  height={26}
                                  positive={getSparklineDirection(spark)}
                                  className="h-full w-full"
                                />
                              </div>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
