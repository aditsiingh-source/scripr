"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Search,
  X,
} from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import SwitchButton from "@/components/kokonutui/switch-button";
import { useScrollLock } from "@/lib/useScrollLock";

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
    const root = document.documentElement;
    if (root.getAttribute("data-theme") !== initial) {
      root.setAttribute("data-theme", initial);
    }
    root.classList.toggle("dark", initial === "dark");
  }, []);

  const applyTheme = useCallback((next: "dark" | "light", instantGuard = false) => {
    const root = document.documentElement;
    if (instantGuard) {
      root.classList.add("theme-switching");
    }
    root.setAttribute("data-theme", next);
    root.classList.toggle("dark", next === "dark");
    root.style.colorScheme = next;
    window.localStorage.setItem("scripr-theme", next);
    if (instantGuard) {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          root.classList.remove("theme-switching");
        });
      });
    }
    setTheme(next);
  }, []);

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

  useScrollLock(searchOpen);

  useEffect(() => {
    if (searchOpen) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(id);
    }
  }, [searchOpen]);


  return (
    <div className="relative min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Unified Floating Chrome (Mobile: slim semi-transparent theme ribbon + capsule; Desktop: transparent floating corners) */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-50 border-b border-[var(--border-subtle)]/70 bg-[var(--bg-canvas)]/72 px-3 py-1.5 backdrop-blur-md md:border-b-0 md:bg-transparent md:px-6 md:pt-4 md:pb-0 md:backdrop-blur-none lg:px-8">
        <div className="flex w-full items-center justify-between gap-2">
          <Link
            href="/"
            aria-label="scripr.in home"
            className="pointer-events-auto inline-flex items-center px-0.5 py-0.5 sm:py-1 transition-opacity hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-strong)] rounded-[6px]"
          >
            <BrandWordmark className="text-[15.5px] sm:text-[19px]" />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="pointer-events-auto inline-flex items-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-glass)] p-[3px] sm:p-1 shadow-[var(--shadow-float)] backdrop-blur-xl"
          >
            <Link
              href="/sectors"
              aria-current={pathname.startsWith("/sectors") ? "page" : undefined}
              className={`pressable inline-flex h-[26px] sm:h-8 items-center rounded-full px-2 sm:px-3.5 text-[11px] sm:text-[12.5px] font-medium tracking-[-0.01em] transition-colors ${
                pathname.startsWith("/sectors")
                  ? "bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              }`}
            >
              Sectors
            </Link>

            <Link
              href="/search"
              aria-label="Search Nifty 500 stocks"
              aria-current={pathname.startsWith("/search") ? "page" : undefined}
              className={`pressable inline-flex h-[26px] sm:h-8 items-center gap-1 sm:gap-1.5 rounded-full px-2 sm:px-3.5 text-[11px] sm:text-[12.5px] font-medium tracking-[-0.01em] transition-colors ${
                pathname.startsWith("/search")
                  ? "bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Search className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 opacity-80" />
              <span>Search</span>
            </Link>

            <span
              aria-hidden="true"
              className="mx-0.5 sm:mx-1 h-3.5 sm:h-4 w-px bg-[var(--border-subtle)] shrink-0"
            />

            <SwitchButton
              size="sm"
              showLabel={false}
              theme={theme}
              onThemeChange={applyTheme}
              className="!h-[26px] !w-[26px] sm:!h-8 sm:!w-8 !rounded-full border-transparent bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] dark:border-transparent dark:bg-transparent dark:text-[var(--text-secondary)] dark:hover:bg-[var(--bg-elevated)] dark:hover:text-[var(--text-primary)] shadow-none"
            />
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`relative z-[1] flex-1 w-full ${
          pathname === "/" ? "pt-0" : "pt-12"
        } md:pt-0`}
      >
        {children}
      </main>

      {/* Minimal Editorial Footer */}
      <footer className="relative z-[1] mt-auto border-t border-[var(--border-subtle)] py-8 pb-10 md:pb-8 text-[11px] text-[var(--text-muted)]">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 text-center sm:text-left">
          <div className="flex items-center gap-4">
            <BrandWordmark className="text-[15px] opacity-80" />
            <span className="hidden sm:inline text-[var(--border-strong)]">·</span>
            <nav aria-label="Footer links" className="flex items-center gap-3">
              <Link href="/about" className="hover:text-[var(--text-primary)] transition-colors">
                About
              </Link>
              <Link href="/sectors" prefetch={false} className="hover:text-[var(--text-primary)] transition-colors">
                Sectors
              </Link>
              <Link href="/privacy" className="hover:text-[var(--text-primary)] transition-colors">
                Privacy
              </Link>
              <Link href="/terms" className="hover:text-[var(--text-primary)] transition-colors">
                Terms
              </Link>
            </nav>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4">
            <p>Personal study notes only · Not SEBI-registered investment advice.</p>
            <span className="hidden sm:inline text-[var(--border-strong)]">·</span>
            <div aria-label="Social links" className="flex items-center gap-3 text-[var(--text-primary)]">
              <a
                href="https://x.com/scripr_in"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="X (@scripr_in)"
                title="X · @scripr_in"
                className="opacity-70 hover:opacity-100 transition-opacity"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
              <a
                href="https://instagram.com/scripr.in"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram (@scripr.in)"
                title="Instagram · @scripr.in"
                className="opacity-70 hover:opacity-100 transition-opacity"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
                </svg>
              </a>
              <a
                href="https://youtube.com/@Scripr"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube (Scripr)"
                title="YouTube · Scripr"
                className="opacity-70 hover:opacity-100 transition-opacity"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Instant 500-Stock Search Modal — mounted only when open */}
      {searchOpen && (
        <div
          data-open={true}
          className="fixed inset-0 z-[110] flex items-start justify-center px-3 pt-16 sm:pt-24 backdrop-blur-md touch-none overscroll-none"
          style={{ backgroundColor: "var(--modal-scrim)" }}
          onClick={closeSearch}
          role="dialog"
          aria-modal="true"
          aria-label="Search Nifty 500 stocks"
        >
          <div
            className="drawer-reveal w-full max-w-xl overflow-hidden rounded-[4px] studio-card border-[var(--border-strong)] shadow-2xl touch-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
              <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              <input
                ref={inputRef}
                type="search"
                role="searchbox"
                name="global-company-search"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                data-lpignore="true"
                data-1p-ignore="true"
                data-form-type="other"
                aria-label="Search companies"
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

            <div className="max-h-[60vh] overflow-y-auto overscroll-contain py-2">
              {query.trim() && (
                <div className="px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  Matches ({matches.length})
                </div>
              )}

              {matches.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-[var(--text-muted)]">
                  No Nifty 500 company matched &ldquo;{query}&rdquo;.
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
      )}
    </div>
  );
}
