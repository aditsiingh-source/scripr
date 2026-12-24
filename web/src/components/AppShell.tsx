"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Home,
  Moon,
  Search,
  Sun,
  X,
} from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";

export interface SearchTicker {
  symbol: string;
  company_name: string;
  nse_industry: string;
  weinstein_stage_number: number | null;
}

const QUICK_PICKS = ["HDFCBANK", "TCS", "RELIANCE", "ETERNAL", "TITAN", "BAJFINANCE"];

function BrandWordmark({ className = "text-[17px]" }: { className?: string }) {
  return (
    <span
      className={`font-display hero-chrome-primary inline-block font-semibold tracking-[-0.055em] leading-[1.0] !pb-0 pr-[0.04em] select-none ${className}`}
    >
      scripr.in
    </span>
  );
}

function moodDotColor(stage: number | null): string {
  switch (stage) {
    case 2:
      return "bg-[var(--signal-bull)]";
    case 1:
      return "bg-[var(--signal-info)]";
    case 3:
      return "bg-[var(--signal-warn)]";
    case 4:
      return "bg-[var(--signal-bear)]";
    default:
      return "bg-[var(--text-muted)]";
  }
}

function moodLabel(stage: number | null): string {
  switch (stage) {
    case 2:
      return "Rising Uptrend";
    case 1:
      return "Building a Base";
    case 3:
      return "Losing Steam";
    case 4:
      return "Downtrend";
    default:
      return "Neutral";
  }
}

function stripCompanySuffix(name: string): string {
  return name
    .replace(/\s+(Limited|Ltd\.?)$/i, "")
    .replace(/\.+$/, "")
    .trim();
}

export function AppShell({
  tickers,
  children,
}: {
  tickers: SearchTicker[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem("scripr-theme");
    const initial = saved === "light" ? "light" : "dark";
    setTheme(initial);
    if (document.documentElement.getAttribute("data-theme") !== initial) {
      document.documentElement.setAttribute("data-theme", initial);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      const root = document.documentElement;
      root.classList.add("theme-switching");
      root.setAttribute("data-theme", next);
      window.localStorage.setItem("scripr-theme", next);
      // Force single synchronous repaint so hero, Read Data pill & marquee flip in the exact same frame
      void root.offsetHeight;
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          root.classList.remove("theme-switching");
        });
      });
      return next;
    });
  }, []);

  const isHome = pathname === "/";

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const quick = QUICK_PICKS.map((sym) => tickers.find((t) => t.symbol === sym)).filter(
        (t): t is SearchTicker => Boolean(t)
      );
      return quick.length > 0 ? quick : tickers.slice(0, 6);
    }
    return tickers
      .filter(
        (t) =>
          t.symbol.toLowerCase().includes(q) ||
          t.company_name.toLowerCase().includes(q) ||
          t.nse_industry.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [query, tickers]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, searchOpen]);

  const openSearch = useCallback(() => {
    setQuery("");
    setSearchOpen(true);
  }, []);

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setQuery("");
  }, []);

  const handleSelect = useCallback(
    (symbol: string) => {
      closeSearch();
      router.push(`/stock/${symbol}`);
    },
    [closeSearch, router]
  );

  // Global Cmd/Ctrl+K or '/' shortcut to open search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
        return;
      }
      if (e.key === "/" && !inField && !searchOpen) {
        e.preventDefault();
        openSearch();
        return;
      }
      if (e.key === "Escape" && searchOpen) {
        e.preventDefault();
        closeSearch();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen, openSearch, closeSearch]);

  useEffect(() => {
    if (searchOpen) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(id);
    }
  }, [searchOpen]);

  return (
    <div className="relative min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop: GoDiverge-inspired whisper-quiet floating chrome */}
      <header className="hidden md:flex pointer-events-none fixed inset-x-0 top-0 z-50 px-5 pt-4 lg:px-7">
        <div className="flex w-full items-center justify-between gap-4">
          {/* Left: Bare signature scripr.in wordmark (no pill) */}
          <Link
            href="/"
            className="pointer-events-auto group inline-flex items-center px-0.5 py-1 transition-opacity hover:opacity-85 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-strong)] rounded-[4px]"
          >
            <BrandWordmark className="text-[19px]" />
          </Link>

          {/* Right: Compact 6px-radius matte action buttons */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={openSearch}
              className="inline-flex h-8 items-center gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3 text-[12px] font-medium text-[var(--text-secondary)] backdrop-blur-md transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
              aria-label="Search 50 Nifty stocks"
            >
              <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <span>search</span>
              <kbd className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[var(--text-muted)]">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Light mode" : "Dark mode"}
              className="pressable inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-glass)] text-[var(--text-secondary)] backdrop-blur-md transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="h-3.5 w-3.5 stroke-[1.75]" />
              ) : (
                <Moon className="h-3.5 w-3.5 stroke-[1.75]" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile: Clean frosted top strip */}
      <header className="md:hidden fixed inset-x-0 top-0 z-50 flex h-12 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3.5 backdrop-blur-md">
        <Link href="/" className="flex items-center">
          <BrandWordmark className="text-[17px]" />
        </Link>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={openSearch}
            className="pressable inline-flex h-7 items-center gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Search Nifty 50 stocks"
          >
            <Search className="h-3 w-3" />
            <span>search</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="pressable inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {theme === "dark" ? (
              <Sun className="h-3.5 w-3.5 stroke-[1.75]" />
            ) : (
              <Moon className="h-3.5 w-3.5 stroke-[1.75]" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-[1] flex-1 w-full pt-12 md:pt-0">{children}</main>

      {/* Minimal Editorial Footer */}
      <footer className="relative z-[1] mt-auto border-t border-[var(--border-subtle)] py-8 text-[11px] text-[var(--text-muted)]">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-2.5 px-4 sm:px-6 text-center sm:text-left">
          <div className="flex items-center">
            <BrandWordmark className="text-[15px] opacity-80" />
          </div>
          <p>Personal study notes only · Not SEBI-registered investment advice.</p>
        </div>
      </footer>

      {/* Mobile Floating Bottom Pill */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-3.5 left-1/2 z-40 -translate-x-1/2 flex items-center gap-1 rounded-full glass-chrome px-2 py-1.5"
      >
        <Link
          href="/"
          className={`flex flex-col items-center justify-center rounded-full px-3.5 py-1.5 text-[10px] font-medium transition-colors ${
            isHome
              ? "text-[var(--text-primary)] bg-[var(--accent-soft)]"
              : "text-[var(--text-secondary)]"
          }`}
        >
          <Home className="h-4 w-4 mb-0.5" />
          <span>Home</span>
        </Link>

        <button
          type="button"
          onClick={openSearch}
          className="flex items-center gap-1.5 rounded-full bg-[var(--lavender)] px-4 py-2.5 text-xs font-semibold text-[var(--lavender-ink)] shadow-lg active:scale-95 transition-transform mx-1 cursor-pointer"
          aria-label="Search 50 Nifty stocks"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Search</span>
        </button>
      </nav>

      {/* Instant 50-Stock Search Modal — smooth spring open & close */}
      <div
        data-open={searchOpen}
        aria-hidden={!searchOpen}
        className="fluid-modal-backdrop fixed inset-0 z-50 flex items-start justify-center px-3 pt-16 sm:pt-24 backdrop-blur-md"
        style={{ backgroundColor: "var(--modal-scrim)" }}
        onClick={closeSearch}
        role="dialog"
        aria-modal="true"
        aria-label="Search Nifty 50 stocks"
      >
        <div
          className="fluid-modal-panel w-full max-w-xl overflow-hidden rounded-xl studio-card border-[var(--border-strong)] shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
            <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
              <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActiveIndex((i) => Math.min(i + 1, Math.max(matches.length - 1, 0)));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActiveIndex((i) => Math.max(i - 1, 0));
                  } else if (e.key === "Enter" && matches[activeIndex]) {
                    e.preventDefault();
                    handleSelect(matches[activeIndex].symbol);
                  }
                }}
                placeholder="Search"
                className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <button
                type="button"
                onClick={closeSearch}
                className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                aria-label="Close search"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto py-2">
              {query.trim() && (
                <div className="px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  Matches ({matches.length})
                </div>
              )}

              {matches.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-[var(--text-muted)]">
                  No Nifty 50 company matched &ldquo;{query}&rdquo;.
                </div>
              ) : (
                matches.map((t, idx) => {
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={t.symbol}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelect(t.symbol)}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                        active ? "bg-[var(--bg-elevated)]" : "hover:bg-[var(--bg-elevated)]/60"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CompanyLogo
                          symbol={t.symbol}
                          companyName={t.company_name}
                          size="sm"
                        />
                        <div className="min-w-0 flex flex-col">
                          <span className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                            {stripCompanySuffix(t.company_name)}
                          </span>
                          <span className="font-mono text-[10px] text-[var(--text-muted)] truncate">
                            {t.symbol} · {t.nse_industry}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <ArrowRight
                          className={`h-3.5 w-3.5 transition-opacity ${
                            active
                              ? "opacity-100 text-[var(--text-primary)]"
                              : "opacity-0"
                          }`}
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-input)] px-4 py-2 font-mono text-[10px] text-[var(--text-muted)]">
              <span>↑↓ navigate · ↵ open essay</span>
              <span>esc to close</span>
            </div>
          </div>
        </div>
    </div>
  );
}
