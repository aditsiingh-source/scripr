"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { fmtPrice } from "@/lib/format";
import { shortCompanyName } from "@/lib/story";
import type { IndexStockSummary, NiftyIndexPayload } from "@/lib/types";

const SEARCH_SUGGESTIONS = ["HDFCBANK", "TCS", "RELIANCE", "TITAN", "INFY"];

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

export interface StoicHeroProps {
  payload: NiftyIndexPayload;
  mobileFrame?: boolean;
}

function HeroSearchInput({
  payload,
  onFocusChange,
  align = "center",
  maxWidthClass = "max-w-[360px] sm:max-w-[380px]",
}: {
  payload: NiftyIndexPayload;
  onFocusChange?: (focused: boolean) => void;
  align?: "center" | "left";
  maxWidthClass?: string;
}) {
  const router = useRouter();
  const [heroQuery, setHeroQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const stockMap = useMemo(() => {
    const map = new Map<string, IndexStockSummary>();
    for (const s of payload.stocks) map.set(s.symbol, s);
    return map;
  }, [payload.stocks]);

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
    onFocusChange?.(searchFocused);
  }, [searchFocused, onFocusChange]);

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

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!searchFocused) setSearchFocused(true);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((p) => (searchResults.length ? (p + 1) % searchResults.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((p) =>
        searchResults.length ? (p - 1 + searchResults.length) % searchResults.length : 0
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

  return (
    <div
      ref={searchBoxRef}
      className={`relative z-30 w-full ${maxWidthClass} ${
        align === "center" ? "mx-auto" : ""
      } text-left`}
    >
      <div
        className={`group flex items-center gap-3 rounded-[13px] bg-[#141417]/85 px-4 py-3.5 backdrop-blur-md transition-all duration-200 ${
          searchFocused
            ? "bg-[#1A1A1E] ring-1 ring-white/10 shadow-[0_24px_70px_-20px_rgba(0,0,0,0.96)]"
            : "hover:bg-[#19191D]"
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
          onKeyDown={handleKeyDown}
          placeholder="Search"
          aria-label="Search any Nifty 50 company"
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
            className="shrink-0 rounded-[4px] p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex shrink-0 items-center rounded-[5px] border border-white/12 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
            ⌘K
          </kbd>
        )}
      </div>

      {/* Unclipped spring autocomplete popover */}
      <div
        role="listbox"
        aria-label="Company search results"
        aria-hidden={!searchFocused}
        data-open={searchFocused}
        className="fluid-popover absolute inset-x-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-[14px] border border-white/15 bg-[#121214]/98 shadow-[0_28px_70px_-20px_rgba(0,0,0,0.96)] backdrop-blur-xl"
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
                      isActive ? "bg-[var(--bg-elevated)]" : "hover:bg-[var(--bg-elevated)]/60"
                    }`}
                  >
                    <CompanyLogo symbol={s.symbol} companyName={s.company_name} size="sm" />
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
  );
}

/* ============================================================================
   VARIANT 01 · CHIAROSCURO CLOSE-UP
   Monumental Leica-Monochrome Thinker Portrait on Pure Silent #09090A
   ============================================================================ */
export function HeroVariantChiaroscuro({ payload, mobileFrame = false }: StoicHeroProps) {
  const [focused, setFocused] = useState(false);

  return (
    <section
      className={`relative w-full bg-[var(--bg-canvas)] ${focused ? "z-50" : "z-20"} ${
        mobileFrame
          ? "px-4 pt-4 pb-10"
          : "px-4 pt-4 pb-12 sm:px-6 sm:pt-8 sm:pb-16"
      }`}
    >
      {/* Whisper-subtle monochrome gallery spotlight + obsidian cliffs emerging from left & right */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
        style={{
          background:
            "radial-gradient(ellipse 52% 46% at 50% 24%, rgba(255,255,255,0.055) 0%, transparent 72%)",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/art/obsidian-side-left.png"
          alt=""
          className={`absolute left-0 top-1/2 -translate-y-1/2 w-auto max-w-none ${
            mobileFrame
              ? "h-[78%] opacity-[0.82]"
              : "h-[78%] sm:h-[94%] opacity-[0.82] sm:opacity-[0.95]"
          }`}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/art/obsidian-side-right.png"
          alt=""
          className={`absolute right-0 top-1/2 -translate-y-1/2 w-auto max-w-none ${
            mobileFrame
              ? "h-[78%] opacity-[0.82]"
              : "h-[78%] sm:h-[94%] opacity-[0.82] sm:opacity-[0.95]"
          }`}
        />
      </div>

      <div
        className={`relative z-10 mx-auto flex w-full flex-col items-center text-center ${
          mobileFrame ? "max-w-[360px]" : "max-w-[920px]"
        }`}
      >
        {/* Monumental close-up portrait of The Thinker emerging seamlessly out of #09090A */}
        <div
          aria-hidden="true"
          className={`pointer-events-none relative mx-auto w-full select-none ${
            mobileFrame
              ? "max-w-[350px]"
              : "max-w-[360px] sm:max-w-[640px] lg:max-w-[740px]"
          }`}
        >
          <div className="relative aspect-[16/9] w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/art/thinker-chiaroscuro-closeup.png"
              alt="The Thinker chiaroscuro portrait"
              className="h-full w-full object-contain object-center"
            />
          </div>
        </div>

        {/* Razor-sharp pure metallic typography — zero noise behind the letters */}
        <h1
          className={`font-display hero-tight relative z-20 text-center font-semibold tracking-[-0.055em] leading-[1.0] ${
            mobileFrame
              ? "-mt-6 text-[50px]"
              : "-mt-6 sm:-mt-12 text-[clamp(50px,9.2vw,110px)]"
          }`}
        >
          <span className="hero-chrome-primary block">Stoic Stock</span>
        </h1>
        <p
          className={`relative z-20 mt-2.5 sm:mt-3.5 text-center font-sans tracking-[0.015em] text-[var(--text-secondary)] ${
            mobileFrame ? "text-[16px]" : "text-[16px] sm:text-[21px]"
          }`}
        >
          Screener made for clarity
        </p>

        {/* Machined Obsidian Search */}
        <div className={mobileFrame ? "mt-6 w-full" : "mt-6 sm:mt-8 w-full"}>
          <HeroSearchInput payload={payload} onFocusChange={setFocused} />
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   VARIANT 02 · OBSIDIAN PLINTH
   Unified Full-Figure Thinker on Carved Black Obsidian Stone + Sans × Serif
   ============================================================================ */
export function HeroVariantObsidianPlinth({ payload, mobileFrame = false }: StoicHeroProps) {
  const [focused, setFocused] = useState(false);

  return (
    <section
      className={`relative w-full bg-[var(--bg-canvas)] ${focused ? "z-50" : "z-20"} ${
        mobileFrame
          ? "px-4 pt-3 pb-10"
          : "px-4 pt-4 pb-12 sm:px-6 sm:pt-8 sm:pb-16"
      }`}
    >
      {/* Pure overhead monochrome light cone + obsidian cliffs framing the edges */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
        style={{
          background:
            "radial-gradient(ellipse 46% 50% at 50% 22%, rgba(255,255,255,0.065) 0%, transparent 72%)",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/art/obsidian-side-left.png"
          alt=""
          className={`absolute left-0 top-1/2 -translate-y-1/2 w-auto max-w-none ${
            mobileFrame
              ? "h-[78%] opacity-[0.82]"
              : "h-[78%] sm:h-[94%] opacity-[0.82] sm:opacity-[0.95]"
          }`}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/art/obsidian-side-right.png"
          alt=""
          className={`absolute right-0 top-1/2 -translate-y-1/2 w-auto max-w-none ${
            mobileFrame
              ? "h-[78%] opacity-[0.82]"
              : "h-[78%] sm:h-[94%] opacity-[0.82] sm:opacity-[0.95]"
          }`}
        />
      </div>

      <div
        className={`relative z-10 mx-auto flex w-full flex-col items-center text-center ${
          mobileFrame ? "max-w-[360px]" : "max-w-[920px]"
        }`}
      >
        {/* Single unified photograph: The Thinker sculpted onto real carved obsidian plinth */}
        <div
          aria-hidden="true"
          className={`pointer-events-none relative mx-auto w-full select-none ${
            mobileFrame
              ? "max-w-[340px]"
              : "max-w-[350px] sm:max-w-[620px] lg:max-w-[700px]"
          }`}
        >
          <div className="relative aspect-[16/9] w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/art/thinker-obsidian-pedestal.png"
              alt="The Thinker seated on carved obsidian plinth"
              className="h-full w-full object-contain object-center"
            />
          </div>
        </div>

        {/* Stoic Museum Typography: Sharp Sans + Classical Italic Serif */}
        <h1
          className={`relative z-20 text-center ${
            mobileFrame ? "-mt-3" : "-mt-3 sm:-mt-8"
          }`}
        >
          <span
            className={`font-display hero-chrome-primary block font-semibold tracking-[-0.055em] leading-[1.0] ${
              mobileFrame ? "text-[50px]" : "text-[clamp(50px,9vw,108px)]"
            }`}
          >
            Stoic Stock
          </span>
        </h1>
        <p
          className={`relative z-20 mt-2.5 sm:mt-3.5 text-center font-serif italic tracking-[0.01em] text-[var(--text-secondary)] ${
            mobileFrame ? "text-[17px]" : "text-[17px] sm:text-[23px]"
          }`}
        >
          Screener made for clarity
        </p>

        {/* Machined Obsidian Search */}
        <div className={mobileFrame ? "mt-6 w-full" : "mt-6 sm:mt-8 w-full"}>
          <HeroSearchInput payload={payload} onFocusChange={setFocused} />
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   VARIANT 03 · STOIC SPLIT (Borderless Gallery Editorial)
   Zero boxes, zero frames — Monumental Chiaroscuro Thinker emerging from pure #09090A
   ============================================================================ */
export function HeroVariantStoicSplit({ payload, mobileFrame = false }: StoicHeroProps) {
  const [focused, setFocused] = useState(false);

  return (
    <section
      className={`relative w-full bg-[var(--bg-canvas)] ${focused ? "z-50" : "z-20"} ${
        mobileFrame
          ? "px-4 pt-3 pb-10"
          : "px-4 pt-4 pb-12 sm:px-6 lg:px-8 sm:pt-12 sm:pb-16"
      }`}
    >
      {/* Subtle asymmetrical studio light behind the sculpture side */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          background: mobileFrame
            ? "radial-gradient(ellipse 68% 42% at 50% 20%, rgba(255,255,255,0.06) 0%, transparent 72%)"
            : "radial-gradient(ellipse 42% 58% at 72% 44%, rgba(255,255,255,0.06) 0%, transparent 72%)",
        }}
      />

      <div
        className={`relative z-10 mx-auto w-full ${
          mobileFrame
            ? "max-w-[360px] flex flex-col items-center text-center"
            : "max-w-[1140px] grid grid-cols-1 lg:grid-cols-12 items-center gap-4 lg:gap-8"
        }`}
      >
        {/* Borderless Sculpture Portrait — top on mobile, right column on desktop */}
        <div
          aria-hidden="true"
          className={`pointer-events-none select-none w-full ${
            mobileFrame
              ? "order-1 max-w-[350px]"
              : "order-1 lg:order-2 lg:col-span-6"
          }`}
        >
          <div
            className={`relative mx-auto w-full ${
              mobileFrame
                ? "aspect-[16/10]"
                : "max-w-[420px] lg:max-w-none aspect-[16/10] lg:aspect-[5/4]"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/art/thinker-chiaroscuro-closeup.png"
              alt="The Thinker bronze sculpture"
              className="h-full w-full object-contain object-center"
            />
          </div>
        </div>

        {/* Left Stoic Typography + Search */}
        <div
          className={
            mobileFrame
              ? "order-2 -mt-5 w-full flex flex-col items-center text-center"
              : "order-2 lg:order-1 lg:col-span-6 -mt-5 lg:mt-0 flex flex-col items-center text-center lg:items-start lg:text-left"
          }
        >
          <h1 className="font-display hero-tight font-semibold tracking-[-0.055em] leading-[1.0]">
            <span
              className={`hero-chrome-primary block ${
                mobileFrame ? "text-[50px]" : "text-[clamp(50px,7.4vw,96px)]"
              }`}
            >
              Stoic Stock
            </span>
          </h1>
          <p
            className={`mt-2.5 sm:mt-3.5 font-sans tracking-[0.015em] text-[var(--text-secondary)] ${
              mobileFrame ? "text-[16px]" : "text-[16px] sm:text-[21px]"
            }`}
          >
            Screener made for clarity
          </p>

          <p
            className={`max-w-[420px] text-[var(--text-secondary)] leading-relaxed ${
              mobileFrame
                ? "mt-3 text-[13.5px]"
                : "mt-3.5 sm:mt-4 text-[13.5px] sm:text-[15.5px]"
            }`}
          >
            Fifty Nifty businesses in five calm minutes. No blinking numbers. Just clarity.
          </p>

          <div className={mobileFrame ? "mt-6 w-full" : "mt-6 sm:mt-8 w-full"}>
            <HeroSearchInput
              payload={payload}
              onFocusChange={setFocused}
              align={mobileFrame ? "center" : "left"}
              maxWidthClass={mobileFrame ? "max-w-[460px]" : "max-w-[460px] mx-auto lg:mx-0"}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
