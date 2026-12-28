"use client";

import { useMemo } from "react";
import { ArrowUpRight } from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { fmtMultiple, fmtPct } from "@/lib/format";
import type { SectorDossier, SectorIndexPoint } from "@/lib/sectorsTypes";
import { SectorHealthBar } from "./SectorHealthBar";

export type WallFilter = "all" | "rising" | "cooling" | "value" | "leaders3y";

export const WALL_FILTERS: { id: WallFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "rising", label: "Rising" },
  { id: "cooling", label: "Falling" },
  { id: "value", label: "Value" },
  { id: "leaders3y", label: "3Y" },
];

function MiniSectorSparkline({
  series,
  positive,
  id,
}: {
  series: SectorIndexPoint[];
  positive: boolean;
  id: string;
}) {
  const geom = useMemo(() => {
    if (series.length < 3) return null;
    const step = Math.max(1, Math.floor(series.length / 28));
    const pts: number[] = [];
    for (let i = 0; i < series.length; i += step) pts.push(series[i].v);
    if (pts[pts.length - 1] !== series[series.length - 1].v) {
      pts.push(series[series.length - 1].v);
    }
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = Math.max(1, max - min);
    const w = 84;
    const h = 30;
    const pad = 2.5;

    const coords = pts.map((v, i) => ({
      x: (i / (pts.length - 1)) * w,
      y: pad + (1 - (v - min) / span) * (h - pad * 2),
    }));
    const d = coords
      .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(" ");
    const area = `${d} L ${w} ${h} L 0 ${h} Z`;
    const last = coords[coords.length - 1];
    return { d, area, last, w, h };
  }, [series]);

  if (!geom) return null;
  const stroke = positive ? "var(--signal-bull)" : "var(--signal-bear)";
  const gradId = `spk-${id.replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <svg
      width={geom.w}
      height={geom.h}
      viewBox={`0 0 ${geom.w} ${geom.h}`}
      className="overflow-visible shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.2" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={geom.area} fill={`url(#${gradId})`} />
      <path
        d={geom.d}
        fill="none"
        stroke={stroke}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={geom.last.x} cy={geom.last.y} r={2.3} fill={stroke} />
    </svg>
  );
}

export function AllSectorsWall({
  sectors,
  filter,
  onSelectSector,
}: {
  sectors: SectorDossier[];
  filter: WallFilter;
  onSelectSector: (name: string) => void;
}) {
  const visible = useMemo(() => {
    if (filter === "rising") {
      return [...sectors]
        .filter((s) => s.advancingPct >= 32)
        .sort((a, b) => b.advancingPct - a.advancingPct);
    }
    if (filter === "cooling") {
      return [...sectors]
        .filter((s) => s.decliningPct >= 45 || s.advancingPct <= 18)
        .sort((a, b) => b.decliningPct - a.decliningPct);
    }
    if (filter === "value") {
      return [...sectors]
        .filter((s) => s.medianPe !== null && s.medianPe > 0)
        .sort((a, b) => (a.medianPe ?? 999) - (b.medianPe ?? 999));
    }
    if (filter === "leaders3y") {
      return [...sectors]
        .filter((s) => s.ret3y !== null)
        .sort((a, b) => (b.ret3y ?? -999) - (a.ret3y ?? -999));
    }
    return sectors;
  }, [sectors, filter]);

  const maxWeight = useMemo(
    () => Math.max(1, ...sectors.map((s) => s.mcapWeightPct)),
    [sectors]
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {visible.map((sec) => {
        const isPos3y = (sec.ret3y ?? 0) >= 0;
        const shareBarPct = Math.max(4, Math.min(100, (sec.mcapWeightPct / maxWeight) * 100));

        // Context-adaptive hero answer — ONLY 1 primary number on the right matching the active filter!
        let heroValue = fmtPct(sec.ret3y, true, 0);
        let heroLabel = "3Y";
        let heroTone = isPos3y ? "text-[var(--signal-bull)]" : "text-[var(--signal-bear)]";

        if (filter === "rising") {
          heroValue = `${sec.advancingPct}%`;
          heroLabel = "Rising";
          heroTone = "text-[var(--signal-bull)]";
        } else if (filter === "cooling") {
          heroValue = `${sec.decliningPct}%`;
          heroLabel = "Falling";
          heroTone = "text-[var(--signal-bear)]";
        } else if (filter === "value") {
          heroValue = fmtMultiple(sec.medianPe);
          heroLabel = "Median P/E";
          heroTone = "text-[var(--text-primary)]";
        }

        return (
          <button
            key={sec.name}
            type="button"
            onClick={() => onSelectSector(sec.name)}
            className="group studio-card rounded-[4px] p-5 sm:p-6 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] active:scale-[0.985] cursor-pointer flex flex-col justify-between gap-5"
          >
            {/* Signal 1 & 2: Identity + Prominent "% of India" on Left · Single Calm Hero Answer on Right */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-[22px] sm:text-[23px] lg:text-[26px] font-semibold tracking-[-0.035em] leading-[1.08] text-[var(--text-primary)]">
                  {sec.shortName}
                </h2>
                <div className="mt-2.5 flex items-baseline gap-1.5">
                  <span className="font-display text-[20px] sm:text-[22px] font-bold tracking-[-0.03em] leading-none text-[var(--text-primary)] tabular-nums">
                    {sec.mcapWeightPct.toFixed(1)}%
                  </span>
                  <span className="text-[12.5px] font-medium text-[var(--text-secondary)]">
                    of India
                  </span>
                </div>
                <div
                  className="mt-1.5 h-[3px] w-full max-w-[160px] rounded-full bg-[var(--bg-elevated)] overflow-hidden"
                  aria-hidden="true"
                >
                  <div
                    className="h-full rounded-full bg-[var(--text-primary)] opacity-80 transition-[width] duration-300"
                    style={{ width: `${shareBarPct}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {(filter === "all" || filter === "leaders3y") && (
                  <div className="hidden sm:block">
                    <MiniSectorSparkline series={sec.series} positive={isPos3y} id={sec.slug} />
                  </div>
                )}
                <div className="text-right">
                  <span
                    className={`block font-display text-[22px] sm:text-[24px] font-bold tracking-[-0.03em] tabular-nums leading-none ${heroTone}`}
                  >
                    {heroValue}
                  </span>
                  <span className="mt-1 block text-[11px] font-medium text-[var(--text-muted)]">
                    {heroLabel}
                  </span>
                </div>
              </div>
            </div>

            {/* Signal 3: Hushed Glass Health Bar (Rising / Flat / Falling written INSIDE) */}
            <SectorHealthBar
              stage1={sec.stage1}
              stage2={sec.stage2}
              stage3={sec.stage3}
              stage4={sec.stage4}
              size="md"
            />

            {/* Signal 4: Top 3 Logos + Stock Count on Left · Clear Tactile Tap Cue on Right */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex items-center gap-1.5 shrink-0">
                  {sec.leaders.slice(0, 3).map((co) => (
                    <div
                      key={co.symbol}
                      className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1.5 overflow-hidden"
                    >
                      <CompanyLogo
                        symbol={co.symbol}
                        companyName={co.companyName}
                        size="sm"
                        className="!h-full !w-full"
                      />
                    </div>
                  ))}
                </div>
                <span className="text-[12.5px] font-medium text-[var(--text-muted)] tabular-nums truncate">
                  {sec.count} stocks
                </span>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--text-primary)] bg-[var(--text-primary)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--bg-canvas)] transition-opacity duration-200 group-hover:opacity-90">
                <span>Explore</span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-[1px] group-hover:-translate-y-[1px]" />
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
