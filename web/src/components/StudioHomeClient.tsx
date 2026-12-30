"use client";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import { useScrollLock } from "@/lib/useScrollLock";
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
  "BHARTIARTL",
  "ICICIBANK",
  "TCS",
  "ITC",
  "SBIN",
  "LT",
  "SUNPHARMA",
  "KOTAKBANK",
  "HINDUNILVR",
  "INFY",
] as const;

const FEATURED_ART: Record<string, string> = {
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
  const [mobileLocked, setMobileLocked] = useState(false);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setMobileLocked(open && typeof window !== "undefined" && window.innerWidth < 640);
  }, [open]);

  useScrollLock(mobileLocked);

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
              className="sm:hidden fixed inset-0 z-[115] bg-[var(--modal-scrim)] backdrop-blur-[4px] touch-none overscroll-none"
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
              className="fixed inset-x-0 bottom-0 z-[120] max-h-[70svh] overflow-hidden rounded-t-[20px] border-t border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] sm:inset-x-auto sm:bottom-auto sm:top-[var(--pop-top)] sm:left-[var(--pop-left)] sm:w-[250px] sm:max-h-[320px] sm:rounded-[12px] sm:border sm:border-[var(--border-strong)]"
            >
              {/* Mobile sheet handle + header */}
              <div className="sm:hidden flex flex-col items-center border-b border-[var(--border-subtle)] px-4 pt-2.5 pb-3 touch-none">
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

              <div className="overflow-y-auto overscroll-contain max-h-[56svh] sm:max-h-[300px] p-1.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-1.5">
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

  // Inline All-100 directory state (always open, starts directly at Search bar)
  const [galleryOpen, setGalleryOpen] = useState(true);

  // Orionedits-style pinned inline-logo fly-in refs (100% zero-reflow GPU compositor engine)
  const posterRunwayRef = useRef<HTMLDivElement>(null);
  const textRunwayRef = useRef<HTMLDivElement>(null);
  const stickyStageRef = useRef<HTMLDivElement>(null);
  const heroStageRef = useRef<HTMLElement>(null);
  const inlineWordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const inlineSlotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const inlineFlyRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const cardLogoSlotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const underlineBarRef = useRef<HTMLSpanElement | null>(null);
  const marchBandRef = useRef<HTMLDivElement | null>(null);
  const marchRowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const outroTitleWrapRef = useRef<HTMLDivElement | null>(null);
  const dockCardRef = useRef<HTMLDivElement | null>(null);
  const searchRowRef = useRef<HTMLDivElement | null>(null);
  const gallerySearchInputRef = useRef<HTMLInputElement | null>(null);
  const all50Ref = useRef<HTMLElement>(null);
  const hasAutoOpenedRef = useRef(false);

  const [isRestoringScroll, setIsRestoringScroll] = useState(false);

  // Restore expanded directory, search query & exact clicked-card scroll position BEFORE paint
  // so there is zero visible top-to-card jump flash on browser Back.
  useLayoutEffect(() => {
    try {
      if ("scrollRestoration" in window.history) {
        window.history.scrollRestoration = "manual";
      }
      const lastSym = sessionStorage.getItem("scripr_last_stock");
      const savedScroll = Number(sessionStorage.getItem("scripr_home_scroll_y") || "0");
      if (sessionStorage.getItem("scripr_gallery_open") === "1") {
        setGalleryOpen(true);
      }
      const savedQuery = sessionStorage.getItem("scripr_gallery_query");
      if (savedQuery) {
        setGalleryQuery(savedQuery);
      }
      if (!lastSym && savedScroll <= 0) return;

      setIsRestoringScroll(true);
      if (savedScroll > 0) {
        window.scrollTo({ top: savedScroll, behavior: "instant" as ScrollBehavior });
      }
      window.requestAnimationFrame(() => {
        const el = lastSym
          ? document.querySelector(`[data-stock-card="${CSS.escape(lastSym)}"]`)
          : null;
        if (el) {
          el.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
        } else if (savedScroll > 0) {
          window.scrollTo({ top: savedScroll, behavior: "instant" as ScrollBehavior });
        }
        sessionStorage.removeItem("scripr_last_stock");
        sessionStorage.removeItem("scripr_home_scroll_y");
        sessionStorage.removeItem("scripr_gallery_query");
        setIsRestoringScroll(false);
      });
    } catch {
      setIsRestoringScroll(false);
    }
    return () => {
      try {
        if ("scrollRestoration" in window.history) {
          window.history.scrollRestoration = "auto";
        }
      } catch {}
    };
  }, []);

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

  // 5 rows × 10 unique stocks = 50 marching logos between "Every stock" and "explained simple."
  const MARCH_ROWS = useMemo(() => {
    const bySym = new Map<string, IndexStockSummary>();
    for (const s of payload.stocks) bySym.set(s.symbol, s);
    const priority = [
      "HDFCBANK", "RELIANCE", "TCS", "BHARTIARTL", "ITC",
      "ICICIBANK", "SBIN", "SUNPHARMA", "HCLTECH",
    ];
    const picked: { symbol: string; name: string }[] = [];
    const seen = new Set<string>();
    for (const sym of priority) {
      const s = bySym.get(sym);
      if (s && !seen.has(sym)) {
        seen.add(sym);
        picked.push({ symbol: s.symbol, name: s.company_name });
      }
    }
    for (const s of payload.stocks) {
      if (picked.length >= 50) break;
      if (!seen.has(s.symbol)) {
        seen.add(s.symbol);
        picked.push({ symbol: s.symbol, name: s.company_name });
      }
    }
    const rows: { symbol: string; name: string }[][] = [];
    for (let r = 0; r < 5; r++) {
      rows.push(picked.slice(r * 10, r * 10 + 10));
    }
    return rows.filter((row) => row.length > 0);
  }, [payload.stocks]);

  // Orionedits-style pinned editorial sentence (120fps pure GPU)
  const STORY_ITEMS = useMemo(() => {
    const items: (
      | { kind: "word"; text: string; breakBefore?: boolean; underline?: boolean }
      | { kind: "logo"; symbol: string; name: string; breakBefore?: boolean }
    )[] = [
      { kind: "word", text: "every" },
      { kind: "word", text: "stock" },
      { kind: "word", text: "explained", breakBefore: true },
      { kind: "word", text: "simple.", underline: true },
    ];
    return items;
  }, []);

  // Static page scroll handler: ONLY blooms the marching logo ribbon from dull -> vivid color
  // as it enters view, and fades in the nav bar once past the hero. Zero sticky/fade/pause rules.
  useEffect(() => {
    const uBar = underlineBarRef.current;
    if (!uBar) return;
    if (typeof IntersectionObserver === "undefined") {
      uBar.style.transform = "scaleX(1)";
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          uBar.style.transform = "scaleX(1)";
          io.disconnect();
        }
      },
      { threshold: 0.5, rootMargin: "0px 0px -15% 0px" }
    );
    io.observe(uBar);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const band = marchBandRef.current;
    if (!band) return;

    let rafId = 0;
    let curP = -1;
    let targetP = 0;
    let endScroll = 420;

    // Measure exact scroll distance from top (scrollY = 0) to when the logo band
    // sits squarely in the viewport sweet spot — guarantees 0% at top with ZERO sudden jump.
    const measure = () => {
      const rect = band.getBoundingClientRect();
      const bandDocTop = rect.top + (window.scrollY || 0);
      const vh = window.innerHeight || 800;
      // Full 100% color arrives right as the band settles into the upper-center of the screen
      endScroll = Math.max(240, bandDocTop - vh * 0.3);
    };

    const computeTarget = () => {
      const sy = Math.max(0, window.scrollY || 0);
      const t = Math.max(0, Math.min(1, sy / endScroll));
      // Hermite smoothstep (zero derivative at 0 and 1 = silk start & silk finish)
      targetP = t * t * (3 - 2 * t);
    };

    const applyFilter = (p: number) => {
      const clamped = Math.max(0, Math.min(1, p));
      const sat = (clamped * 100).toFixed(2);
      const bright = (0.78 + clamped * 0.22).toFixed(3);
      const op = (0.62 + clamped * 0.38).toFixed(3);
      // saturate(100%) brightness(1.000) is visually identical to "none" (zero end-pop)
      const filterStr =
        clamped >= 0.999 ? "none" : `saturate(${sat}%) brightness(${bright})`;

      for (const rowEl of marchRowRefs.current) {
        if (!rowEl) continue;
        rowEl.style.filter = filterStr;
        rowEl.style.opacity = op;
      }
    };

    const tick = () => {
      rafId = 0;
      computeTarget();

      if (curP < 0) {
        curP = targetP;
      } else {
        const diff = targetP - curP;
        if (Math.abs(diff) < 0.0008) {
          curP = targetP;
        } else {
          // Damped lerp glides smoothly even across discrete mouse-wheel ticks
          curP += diff * 0.14;
          rafId = window.requestAnimationFrame(tick);
        }
      }

      applyFilter(curP);
    };

    const schedule = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onResize = () => {
      measure();
      schedule();
    };

    const onPageShow = () => {
      measure();
      curP = -1;
      tick();
    };

    measure();
    tick();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("pageshow", onPageShow);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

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
    const filtered = payload.stocks.filter((s) => {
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
    if (q || selectedSector !== "All" || selectedStage !== "All" || selectedPhase !== "All" || selectedIndex !== "All") {
      return filtered;
    }
    // Default homepage: show 12 top stocks (even rows on 2/3/4-col grids),
    // with the top 5 pinned first.
    const topOrder = ["HDFCBANK", "RELIANCE", "TCS", "BHARTIARTL", "ITC"];
    const bySym = new Map<string, IndexStockSummary>();
    const rest: IndexStockSummary[] = [];
    for (const s of filtered) {
      if (topOrder.includes(s.symbol)) bySym.set(s.symbol, s);
      else rest.push(s);
    }
    const topFive = topOrder
      .map((sym) => bySym.get(sym))
      .filter((s): s is IndexStockSummary => Boolean(s));
    return [...topFive, ...rest].slice(0, 12);
  }, [payload.stocks, selectedSector, selectedStage, selectedPhase, selectedIndex, galleryQuery]);

  return (
    <div
      className={`w-full overflow-x-clip bg-transparent text-[var(--text-primary)] ${
        isRestoringScroll ? "opacity-0" : "opacity-100 transition-opacity duration-75"
      }`}
    >
      {/* ─── SECTION 1: CINEMA POSTER HERO (Static, zero fading) ─── */}
      <section
        ref={heroStageRef}
        className={`hero-gallery obsidian-spotlight relative flex min-h-[68svh] sm:min-h-[74svh] w-full flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 pt-14 pb-4 sm:px-6 sm:pt-16 sm:pb-6 ${searchFocused ? "z-50" : "z-20"}`}
      >
        {/* Asymmetric volcanic obsidian formations emerging from left & right edges */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden select-none"
        >
          {/* Left obsidian cliff — Dark mode WebP */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/art/obsidian-side-left.webp"
            alt=""
            loading="eager"
            fetchPriority="high"
            decoding="sync"
            draggable={false}
            className="hero-cliff-dark absolute left-0 top-1/2 -translate-y-1/2 h-[78%] sm:h-[94%] w-auto max-w-none opacity-[0.82] sm:opacity-[0.95]"
          />
          {/* Right obsidian cliff — Dark mode WebP */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/art/obsidian-side-right.webp"
            alt=""
            loading="eager"
            fetchPriority="high"
            decoding="sync"
            draggable={false}
            className="hero-cliff-dark absolute right-0 top-1/2 -translate-y-1/2 h-[78%] sm:h-[94%] w-auto max-w-none opacity-[0.82] sm:opacity-[0.95]"
          />
          {/* Left white obsidian cliff — Exact 1:1 RGBA alpha match */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/art/obsidian-side-left-light.webp"
            alt=""
            loading="eager"
            decoding="sync"
            draggable={false}
            className="hero-cliff-light absolute left-0 top-1/2 -translate-y-1/2 h-[78%] sm:h-[94%] w-auto max-w-none opacity-[0.88] sm:opacity-[0.95]"
          />
          {/* Right white obsidian cliff — Exact 1:1 RGBA alpha match */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/art/obsidian-side-right-light.webp"
            alt=""
            loading="eager"
            decoding="sync"
            draggable={false}
            className="hero-cliff-light absolute right-0 top-1/2 -translate-y-1/2 h-[78%] sm:h-[94%] w-auto max-w-none opacity-[0.88] sm:opacity-[0.95]"
          />
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-[920px] flex-col items-center text-center">
          {/* Metallic flagship headline + subheader grouped above The Thinker */}
          <h1 className="font-display hero-tight relative z-20 -mt-4 sm:-mt-6 text-center text-[clamp(56px,11.7vw,124px)] font-semibold tracking-[-0.06em] leading-[0.98]">
            <span className="hero-chrome-primary block">scripr.in</span>
          </h1>
          <p className="relative z-20 mt-2 sm:mt-2.5 max-w-[320px] sm:max-w-none text-balance text-center font-sans text-[15px] sm:text-[20px] font-normal tracking-[0.01em] text-[var(--text-secondary)]">
            Fundamental analysis made
            <br />
            for the clarity of your mind
          </p>

          {/* Seamless dark bronze The Thinker statue filling the hero center */}
          <div
            aria-hidden="true"
            className="pointer-events-none relative mx-auto mt-1 sm:mt-2 w-full max-w-[330px] sm:max-w-[540px] lg:max-w-[610px] select-none"
          >
            <div className="relative aspect-[16/9] w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/art/the-thinker.webp"
                alt="The Thinker statue"
                loading="eager"
                fetchPriority="high"
                decoding="sync"
                draggable={false}
                className="hero-thinker-dark h-full w-full object-contain object-center"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/art/the-thinker-light.webp"
                alt="The Thinker statue"
                loading="eager"
                decoding="sync"
                draggable={false}
                className="hero-thinker-light h-full w-full object-contain object-center"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ─── SECTION 2: STATIC SHOWCASE (Every stock → 5x10 marching logos blooming on scroll → explained simple.) ─── */}
      <div className="mx-auto w-full max-w-[1140px] px-4 sm:px-6 lg:px-8 pb-12 sm:pb-20">
        {(() => {
          return (
            <section
              ref={posterRunwayRef}
              className="home-poster-runway pointer-events-none relative pt-0 pb-10 sm:pt-2 sm:pb-14 z-10"
            >
              <div className="flex flex-col items-center justify-center px-1 sm:px-6">
                <div className="font-display text-center text-balance text-[clamp(30px,8.2vw,38px)] sm:text-[clamp(36px,4.5vw,56px)] font-semibold tracking-[-0.03em] leading-[1.3] sm:leading-[1.36] text-[var(--text-primary)] max-w-full sm:max-w-[1020px]">
                  {STORY_ITEMS.slice(0, 2).map((item, idx) => {
                    if (item.kind !== "word") return null;
                    return (
                      <span
                        key={`tw-top-${idx}`}
                        style={{ marginRight: idx === 1 ? 0 : "0.26em" }}
                        className="inline-block"
                      >
                        {item.text}
                      </span>
                    );
                  })}
                </div>

                  {/* 5 rows × 10 stocks marching right → left infinitely (monochrome at top → slowly blooms to full color on scroll) */}
                  <div
                    ref={marchBandRef}
                    aria-hidden="true"
                    className="stock-march-mask relative my-6 sm:my-8 w-full overflow-hidden flex flex-col gap-5 sm:gap-6"
                  >
                    {MARCH_ROWS.map((row, rIdx) => {
                      const offsets = ["0s", "-14s", "-7s", "-21s", "-11s"];
                      const direction = rIdx % 2 === 1 ? "reverse" : "normal";
                      return (
                        <div
                          key={`march-row-${rIdx}`}
                          ref={(el) => {
                            marchRowRefs.current[rIdx] = el;
                          }}
                          style={{
                            opacity: 0.62,
                            filter: "saturate(0%) brightness(0.78)",
                          }}
                          className="w-full overflow-hidden"
                        >
                          <div
                            style={{
                              animationDelay: offsets[rIdx % offsets.length],
                              animationDirection: direction,
                            }}
                            className="stock-march-track items-center"
                          >
                            {[...row, ...row].map((stock, sIdx) => (
                              <div
                                key={`${stock.symbol}-${sIdx}`}
                                className="w-[88px] sm:w-[112px] shrink-0 flex items-center justify-center"
                              >
                                <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center">
                                  <CompanyLogo
                                    symbol={stock.symbol}
                                    companyName={stock.name}
                                    size="md"
                                    priority={sIdx < row.length}
                                    className="!h-full !w-full"
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                <div className="font-display text-center text-balance text-[clamp(30px,8.2vw,38px)] sm:text-[clamp(36px,4.5vw,56px)] font-semibold tracking-[-0.03em] leading-[1.3] sm:leading-[1.36] text-[var(--text-primary)] max-w-full sm:max-w-[1020px]">
                  {STORY_ITEMS.slice(2).map((item, idx) => {
                    if (item.kind !== "word") return null;
                    const isLast = idx === 1;
                    return (
                      <span
                        key={`tw-bot-${idx}`}
                        style={{ marginRight: isLast ? 0 : "0.26em" }}
                        className="inline-block"
                      >
                        {item.underline ? (
                          <>
                            <span className="relative inline-block font-extrabold">
                              {item.text.replace(/\.$/, "")}
                              <span
                                ref={underlineBarRef}
                                aria-hidden="true"
                                style={{
                                  transform: "scaleX(0)",
                                  transformOrigin: "left center",
                                  transition: "transform 950ms cubic-bezier(0.22, 1, 0.36, 1)",
                                  willChange: "transform",
                                }}
                                className="pointer-events-none absolute left-0 right-0 -bottom-[0.06em] h-[0.075em] min-h-[2px] rounded-full bg-current"
                              />
                            </span>
                            {item.text.endsWith(".") ? "." : ""}
                          </>
                        ) : (
                          item.text
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        })()}

        {/* ─── SECTION 3: INLINE ALL-100 DIRECTORY ("start with any company") ─── */}
        <section ref={all50Ref} id="all-50" className="home-all50-section relative z-10 scroll-mt-20 mt-16 sm:mt-24 pt-0">
          <h2 className="font-display text-center text-[clamp(36px,9.6vw,50px)] sm:text-[clamp(48px,5.8vw,74px)] font-semibold tracking-[-0.04em] leading-[1.1] text-[var(--text-primary)] mb-7 sm:mb-9">
            start with any company
          </h2>
          <div
            ref={searchRowRef}
            id="inline-all-50-directory"
            className="border-t border-[var(--border-subtle)] pt-6 sm:pt-8"
          >
            <div>
              <div className="space-y-4 px-[2px] pt-[2px] pb-2">
                {/* Theme-matched search link that redirects straight to /search */}
                <div className="relative mx-auto w-full max-w-xl">
                  <Link
                    href="/search?focus=1"
                    aria-label="Search any company"
                    className="home-search-input flex h-11 w-full items-center gap-3 rounded-[4px] border px-4 text-[14px] shadow-sm transition-[transform,border-color,opacity] duration-150 hover:border-[var(--text-secondary)] active:scale-[0.99] active:opacity-85 focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
                  >
                    <Search className="home-search-icon h-4 w-4 shrink-0" />
                    <span className="opacity-65">Search any company...</span>
                  </Link>
                </div>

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
                              if (galleryQuery.trim()) {
                                sessionStorage.setItem("scripr_gallery_query", galleryQuery);
                              } else {
                                sessionStorage.removeItem("scripr_gallery_query");
                              }
                            } catch {}
                          }}
                          tabIndex={galleryOpen ? 0 : -1}
                          className="obsidian-plate pressable group flex flex-col justify-between gap-2.5 sm:gap-3.5 rounded-[4px] p-3 sm:p-4 hover:-translate-y-0.5 hover:border-white/22"
                        >
                          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                            <div
                              ref={(el) => {
                                const storyIdx = ["HDFCBANK", "RELIANCE", "TCS", "BHARTIARTL", "ITC"].indexOf(
                                  stock.symbol
                                );
                                if (storyIdx !== -1) {
                                  cardLogoSlotRefs.current[storyIdx] = el;
                                }
                              }}
                              className="shrink-0"
                            >
                              <CompanyLogo
                                symbol={stock.symbol}
                                companyName={stock.company_name}
                                size="sm"
                                priority
                                className="sm:h-10 sm:w-10"
                              />
                            </div>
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

                {(payload.count ?? payload.stocks.length) > galleryStocks.length && (
                  <Link
                    href="/search"
                    className="pressable mt-4 flex w-full items-center justify-center rounded-[4px] bg-[var(--accent)] px-4 py-3.5 text-[var(--accent-contrast)] transition-[transform,opacity] duration-150 hover:opacity-92 active:scale-[0.99]"
                  >
                    <span className="font-display text-[17px] font-semibold tracking-[-0.055em] leading-none">
                      More Stocks
                    </span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
