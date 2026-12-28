"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { SectorsPagePayload } from "@/lib/sectorsTypes";
import { AllSectorsWall, WALL_FILTERS, type WallFilter } from "./AllSectorsWall";
import { IndexAnatomySection } from "./IndexAnatomySection";
import { SectorFocusSheet } from "./SectorFocusSheet";

type ExplorerTab = "sectors" | "indices";

const SECTORS_STATE_KEY = "scripr_sectors_state";

interface SavedSectorsState {
  tab: ExplorerTab;
  filter: WallFilter;
  scrollY: number;
  sectorName: string | null;
  sheetScrollTop: number;
  range?: "1Y" | "3Y" | "5Y";
}

function getTrueScrollY(): number {
  const bodyTop = document.body.style.top;
  if (document.body.style.position === "fixed" && bodyTop) {
    const parsed = Math.abs(parseInt(bodyTop, 10));
    if (Number.isFinite(parsed)) return parsed;
  }
  return window.scrollY;
}

export function SectorsClient({ payload }: { payload: SectorsPagePayload }) {
  const [openSectorName, setOpenSectorName] = useState<string | null>(null);
  const [tab, setTab] = useState<ExplorerTab>("sectors");
  const [filter, setFilter] = useState<WallFilter>("all");
  const [restoreSheet, setRestoreSheet] = useState<{
    sectorName: string;
    scrollTop: number;
    range?: "1Y" | "3Y" | "5Y";
  } | null>(null);
  const restoredRef = useRef(false);

  // Restore exact tab, filter, page scroll, and open sector sheet when coming back from a stock card
  useLayoutEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    try {
      const raw = window.sessionStorage.getItem(SECTORS_STATE_KEY);
      if (raw) {
        window.sessionStorage.removeItem(SECTORS_STATE_KEY);
        const parsed = JSON.parse(raw) as Partial<SavedSectorsState>;
        if (parsed.tab === "sectors" || parsed.tab === "indices") {
          setTab(parsed.tab);
        }
        if (
          parsed.filter &&
          WALL_FILTERS.some((f) => f.id === parsed.filter)
        ) {
          setFilter(parsed.filter);
        }
        const y = typeof parsed.scrollY === "number" ? Math.max(0, parsed.scrollY) : 0;
        if (parsed.sectorName && payload.sectors.some((s) => s.name === parsed.sectorName)) {
          setRestoreSheet({
            sectorName: parsed.sectorName,
            scrollTop: Math.max(0, parsed.sheetScrollTop ?? 0),
            range: parsed.range,
          });
          setOpenSectorName(parsed.sectorName);
          // Scroll underlying page to exact position once unlocked or right after paint
          window.requestAnimationFrame(() => {
            window.scrollTo({ top: y, left: 0, behavior: "instant" as ScrollBehavior });
          });
        } else if (y > 0) {
          window.requestAnimationFrame(() => {
            window.scrollTo({ top: y, left: 0, behavior: "instant" as ScrollBehavior });
          });
        }
        return;
      }
    } catch {}
  }, [payload.sectors]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "indices") {
      setTab("indices");
    }
    const focus = params.get("focus")?.trim().toLowerCase();
    if (!focus) return;
    const match =
      payload.sectors.find(
        (s) =>
          s.slug.toLowerCase() === focus ||
          s.shortName.toLowerCase() === focus ||
          s.name.toLowerCase() === focus
      ) ?? payload.sectors.find((s) => s.name.toLowerCase().includes(focus));
    if (match) {
      setOpenSectorName(match.name);
    }
  }, [payload.sectors]);

  const openSector = useMemo(
    () => (openSectorName ? payload.sectors.find((s) => s.name === openSectorName) ?? null : null),
    [payload.sectors, openSectorName]
  );

  const handleOpenSector = useCallback((name: string) => {
    setRestoreSheet(null);
    setOpenSectorName(name);
  }, []);

  const handleBeforeOpenStockFromSheet = useCallback(
    (sectorName: string, sheetScrollTop: number, range: "1Y" | "3Y" | "5Y") => {
      try {
        const state: SavedSectorsState = {
          tab,
          filter,
          scrollY: getTrueScrollY(),
          sectorName,
          sheetScrollTop,
          range,
        };
        window.sessionStorage.setItem(SECTORS_STATE_KEY, JSON.stringify(state));
      } catch {}
    },
    [tab, filter]
  );

  const handleBeforeOpenStockFromIndices = useCallback(() => {
    try {
      const state: SavedSectorsState = {
        tab: "indices",
        filter,
        scrollY: window.scrollY,
        sectorName: null,
        sheetScrollTop: 0,
      };
      window.sessionStorage.setItem(SECTORS_STATE_KEY, JSON.stringify(state));
    } catch {}
  }, [filter]);

  const activeFilterIdx = WALL_FILTERS.findIndex((f) => f.id === filter);
  const activeTabIdx = tab === "sectors" ? 0 : 1;

  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 sm:px-6 pt-10 md:pt-28 pb-24 space-y-6 sm:space-y-8">
      {/* Pure Gallery Header + Signature Sliding Mode Switch */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <h1 className="font-display text-[40px] sm:text-[56px] font-semibold tracking-[-0.05em] leading-[0.95] text-[var(--text-primary)]">
          India, by sector.
        </h1>

        <div
          role="tablist"
          aria-label="Sectors or Nifty Indices"
          className="relative grid grid-cols-2 rounded-[11px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1 w-full sm:w-[280px] shrink-0"
        >
          <div
            aria-hidden="true"
            style={{ transform: `translate3d(${activeTabIdx * 100}%, 0, 0)` }}
            className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-8px)/2)] rounded-[8px] bg-[var(--text-primary)] transition-transform duration-250 ease-out"
          />
          <button
            type="button"
            role="tab"
            aria-selected={tab === "sectors"}
            onClick={() => setTab("sectors")}
            className={`relative z-10 rounded-[8px] py-2 font-display text-[14.5px] font-semibold transition-colors cursor-pointer ${
              tab === "sectors"
                ? "text-[var(--bg-canvas)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Sectors
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "indices"}
            onClick={() => setTab("indices")}
            className={`relative z-10 rounded-[8px] py-2 font-display text-[14.5px] font-semibold transition-colors cursor-pointer ${
              tab === "indices"
                ? "text-[var(--bg-canvas)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Nifty Indices
          </button>
        </div>
      </header>

      {/* Main Content */}
      {tab === "sectors" ? (
        <section className="space-y-5">
          {/* Crisp 1-Word Smooth Sliding Filter Bar (fits even 320px phones effortlessly!) */}
          <div className="relative grid grid-cols-5 rounded-[11px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
            <div
              aria-hidden="true"
              style={{ transform: `translate3d(${activeFilterIdx * 100}%, 0, 0)` }}
              className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-8px)/5)] rounded-[8px] bg-[var(--bg-elevated)] ring-1 ring-[var(--border-strong)] transition-transform duration-250 ease-out"
            />
            {WALL_FILTERS.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`relative z-10 rounded-[8px] py-2.5 text-center font-display text-[13px] sm:text-[14.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "text-[var(--text-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <AllSectorsWall
            sectors={payload.sectors}
            filter={filter}
            onSelectSector={handleOpenSector}
          />
        </section>
      ) : (
        <IndexAnatomySection
          indices={payload.indices}
          onSelectSector={handleOpenSector}
          onBeforeOpenStock={handleBeforeOpenStockFromIndices}
        />
      )}

      {/* Quiet Explore Stocks CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-8">
        <div>
          <h3 className="font-display text-[22px] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
            Explore all 500 stocks
          </h3>
          <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
            Search and filter every Nifty 500 business in plain English.
          </p>
        </div>
        <Link
          href="/search"
          prefetch={false}
          className="pressable inline-flex items-center gap-2 rounded-[10px] bg-[var(--text-primary)] px-6 py-3 text-[14px] font-semibold text-[var(--bg-canvas)] hover:opacity-90 transition-opacity shrink-0 self-start sm:self-auto"
        >
          <span>Explore Stocks</span>
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Focused Sector Sheet */}
      {openSector && (
        <SectorFocusSheet
          sectors={payload.sectors}
          sector={openSector}
          baseline={payload.baseline}
          initialScrollTop={
            restoreSheet?.sectorName === openSector.name ? restoreSheet.scrollTop : undefined
          }
          initialRange={
            restoreSheet?.sectorName === openSector.name ? restoreSheet.range : undefined
          }
          onBeforeOpenStock={handleBeforeOpenStockFromSheet}
          onClose={() => {
            setRestoreSheet(null);
            setOpenSectorName(null);
          }}
          onSelectSector={handleOpenSector}
        />
      )}
    </div>
  );
}
