"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { fmtCroreCompact, fmtMultiple, fmtPct, fmtPrice, fmtShortDate } from "@/lib/format";
import type { IndexAnatomy, SectorIndexPoint } from "@/lib/sectorsTypes";
import { SectorHealthBar } from "./SectorHealthBar";

type RaceRange = "1Y" | "3Y" | "5Y";

// Curated harmonious 6-tone palette for the Sculptural Donut Chart
const RING_PALETTE = [
  "#4f9cf0", // Calm Cobalt (#1 sector)
  "#5ac87b", // Sage Emerald (#2)
  "#e2b84f", // Warm Gold (#3)
  "#9b87f5", // Soft Iris (#4)
  "#e88278", // Muted Coral (#5)
  "#52cbb8", // Seafoam (#6)
  "#3f3f46", // Quiet Charcoal (Others)
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function sliceByYears(series: SectorIndexPoint[], years: number): SectorIndexPoint[] {
  if (series.length < 2) return series;
  const last = series[series.length - 1];
  const dt = new Date(`${last.d}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return series;
  dt.setFullYear(dt.getFullYear() - years);
  const cutoff = dt.toISOString().slice(0, 10);
  const sliced = series.filter((p) => p.d >= cutoff);
  return sliced.length >= 4 ? sliced : series;
}

function buildSmoothCurve(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function IndexAnatomySection({
  indices,
  onSelectSector,
  onBeforeOpenStock,
}: {
  indices: IndexAnatomy[];
  onSelectSector: (name: string) => void;
  onBeforeOpenStock?: () => void;
}) {
  const visibleIndices = useMemo(
    () => indices.filter((idx) => idx.id !== "NIFTYNEXT50"),
    [indices]
  );

  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [activeSlice, setActiveSlice] = useState<string | null>(null);
  const [range, setRange] = useState<RaceRange>("5Y");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [chartWidth, setChartWidth] = useState<number>(680);

  const chartBoxRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const safeIdx = selectedIdx < visibleIndices.length ? selectedIdx : 0;
  const current = visibleIndices[safeIdx] ?? visibleIndices[0];

  useEffect(() => {
    const el = chartBoxRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w >= 200) setChartWidth(w);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [current?.id]);

  // Build richer, sculptural SVG donut arcs
  const donutArcs = useMemo(() => {
    if (!current) return [];
    const total = current.slices.reduce((a, b) => a + b.weightPct, 0) || 100;
    const gapDeg = 2.0;
    let cursor = 0;
    return current.slices.map((sl, i) => {
      const sweep = (sl.weightPct / total) * 360;
      const start = cursor + gapDeg / 2;
      const end = Math.max(start + 1.2, cursor + sweep - gapDeg / 2);
      cursor += sweep;
      const color =
        sl.sector === "Others"
          ? RING_PALETTE[RING_PALETTE.length - 1]
          : RING_PALETTE[i % (RING_PALETTE.length - 1)];
      return {
        ...sl,
        color,
        d: describeArc(132, 132, 95, start, end),
      };
    });
  }, [current]);

  const focusedSlice = useMemo(
    () => (activeSlice ? donutArcs.find((a) => a.sector === activeSlice) ?? null : null),
    [activeSlice, donutArcs]
  );

  // Single-index ₹100 curve strictly for the active index (e.g. ₹100 in Nifty 50)
  const race = useMemo(() => {
    if (!current) return null;
    const yrs = range === "1Y" ? 1 : range === "3Y" ? 3 : 5;
    const sliced = sliceByYears(current.series, yrs);
    if (sliced.length < 2) return null;

    const baseVal = sliced[0].v > 0 ? sliced[0].v : 100;
    let minV = 100;
    let maxV = 100;
    const rows = sliced.map((pt) => {
      const v = (pt.v / baseVal) * 100;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
      return { date: pt.d, v };
    });

    const span = Math.max(16, maxV - minV);
    const pad = span * 0.14;
    return {
      rows,
      last: rows[rows.length - 1],
      minV: Math.max(0, Math.floor((minV - pad) / 5) * 5),
      maxV: Math.ceil((maxV + pad) / 5) * 5,
    };
  }, [current, range]);

  const isCompact = chartWidth < 520;
  const W = chartWidth;
  const H = isCompact ? 236 : 290;
  const padL = isCompact ? 42 : 52;
  const padR = isCompact ? 16 : 24;
  const padT = 18;
  const padB = 28;
  const plotW = Math.max(120, W - padL - padR);
  const plotH = H - padT - padB;

  const raceGeom = useMemo(() => {
    if (!race || race.rows.length < 2) return null;
    const ySpan = Math.max(1, race.maxV - race.minV);
    const toX = (i: number) => padL + (i / (race.rows.length - 1)) * plotW;
    const toY = (v: number) => padT + (1 - (v - race.minV) / ySpan) * plotH;

    const pts = race.rows.map((r, i) => ({ x: toX(i), y: toY(r.v), val: r.v }));
    const linePath = buildSmoothCurve(pts);
    const lastPt = pts[pts.length - 1];
    const areaPath = `${linePath} L ${lastPt.x.toFixed(1)} ${(H - padB).toFixed(1)} L ${padL} ${(H - padB).toFixed(1)} Z`;

    const yTicks: number[] = [];
    const steps = isCompact ? 3 : 4;
    for (let i = 0; i <= steps; i++) {
      yTicks.push(Math.round((race.minV + (ySpan * i) / steps) / 5) * 5);
    }

    const minYearGap = isCompact ? 54 : 70;
    const yearTicks: { x: number; label: string }[] = [];
    const seenYears = new Set<string>();
    race.rows.forEach((r, i) => {
      const yr = r.date.slice(0, 4);
      const x = toX(i);
      if (!seenYears.has(yr)) {
        seenYears.add(yr);
        if (yearTicks.length > 0 && x - yearTicks[yearTicks.length - 1].x < minYearGap) {
          yearTicks[yearTicks.length - 1] = { x, label: yr };
        } else {
          yearTicks.push({ x, label: yr });
        }
      }
    });

    return {
      pts,
      linePath,
      areaPath,
      lastPt,
      yTicks: Array.from(new Set(yTicks)),
      yearTicks,
      toX,
      toY,
    };
  }, [race, W, H, padL, padR, plotW, plotH, isCompact]);

  const activeRaceRow =
    race && hoverIdx !== null && race.rows[hoverIdx]
      ? race.rows[hoverIdx]
      : race?.last ?? null;

  const isPositive = activeRaceRow ? activeRaceRow.v >= 100 : true;
  const lineColor = isPositive ? "var(--signal-bull)" : "var(--signal-bear)";
  const returnPct = activeRaceRow ? activeRaceRow.v - 100 : 0;

  function handleScrub(clientX: number) {
    const svg = svgRef.current;
    if (!svg || !race || race.rows.length < 2) return;
    const rect = svg.getBoundingClientRect();
    const relX = clientX - rect.left;
    const frac = Math.max(0, Math.min(1, (relX - padL) / plotW));
    setHoverIdx(Math.round(frac * (race.rows.length - 1)));
  }

  if (!current) return null;

  return (
    <section className="space-y-6">
      {/* Smooth Sliding Index Selector (Nifty 50 | Nifty 500) */}
      <div className="relative grid grid-cols-2 rounded-[11px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
        <div
          aria-hidden="true"
          style={{ transform: `translate3d(${safeIdx * 100}%, 0, 0)` }}
          className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-8px)/2)] rounded-[8px] bg-[var(--bg-elevated)] ring-1 ring-[var(--border-strong)] transition-transform duration-250 ease-out"
        />
        {visibleIndices.map((idx, i) => {
          const active = i === safeIdx;
          return (
            <button
              key={idx.id}
              type="button"
              onClick={() => {
                setSelectedIdx(i);
                setActiveSlice(null);
                setHoverIdx(null);
              }}
              className={`relative z-10 rounded-[8px] py-2.5 text-center font-display text-[14px] sm:text-[15.5px] font-semibold transition-colors cursor-pointer ${
                active
                  ? "text-[var(--text-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
              }`}
            >
              {idx.name}
            </button>
          );
        })}
      </div>

      {/* 1. SCULPTURAL DONUT STAGE + SECTOR BREAKDOWN + HEALTH BAR */}
      <div className="studio-card rounded-[4px] p-5 sm:p-8 space-y-7">
        {/* Index Header + Market Cap Only */}
        <div className="flex flex-col gap-5 pb-6 border-b border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="font-display text-[30px] sm:text-[42px] font-semibold tracking-[-0.045em] leading-none text-[var(--text-primary)]">
              {current.name}
            </h2>
            <span className="font-display text-[20px] sm:text-[24px] font-semibold tracking-[-0.03em] text-[var(--text-secondary)] tabular-nums">
              {fmtCroreCompact(current.totalMarketCapCr)}
            </span>
          </div>

          {/* 3 Clean Balanced Metric Tiles (P/E, ROE, Rising) */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
            <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3.5 py-3 sm:px-4 sm:py-3.5">
              <span className="block text-[11.5px] sm:text-[12px] font-medium text-[var(--text-muted)]">
                P/E
              </span>
              <span className="mt-1 block font-display text-[22px] sm:text-[26px] font-bold tracking-[-0.03em] leading-none tabular-nums text-[var(--text-primary)]">
                {fmtMultiple(current.medianPe)}
              </span>
              <span className="mt-1.5 hidden sm:block text-[11.5px] text-[var(--text-muted)]">
                Median valuation
              </span>
            </div>

            <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3.5 py-3 sm:px-4 sm:py-3.5">
              <span className="block text-[11.5px] sm:text-[12px] font-medium text-[var(--text-muted)]">
                ROE
              </span>
              <span className="mt-1 block font-display text-[22px] sm:text-[26px] font-bold tracking-[-0.03em] leading-none tabular-nums text-[var(--text-primary)]">
                {fmtPct(current.medianRoe)}
              </span>
              <span className="mt-1.5 hidden sm:block text-[11.5px] text-[var(--text-muted)]">
                Return on equity
              </span>
            </div>

            <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3.5 py-3 sm:px-4 sm:py-3.5 flex flex-col justify-between">
              <div>
                <span className="block text-[11.5px] sm:text-[12px] font-medium text-[var(--text-muted)]">
                  Rising
                </span>
                <span className="mt-1 block font-display text-[22px] sm:text-[26px] font-bold tracking-[-0.03em] leading-none tabular-nums text-[var(--signal-bull)]">
                  {current.advancingPct}%
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--signal-bull)] transition-[width] duration-300"
                  style={{ width: `${Math.max(4, Math.min(100, current.advancingPct))}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Sculptural Donut Chart + Tactile Sector List */}
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-8 items-center">
          {/* Upgraded 264px SVG Donut Chart with Inner Ring Frame & Live Center Focal Readout */}
          <div className="relative mx-auto flex h-[244px] w-[244px] sm:h-[264px] sm:w-[264px] items-center justify-center select-none">
            <svg viewBox="0 0 264 264" className="h-full w-full overflow-visible">
              {/* Quiet backing track & inner hairline ring */}
              <circle
                cx="132"
                cy="132"
                r="95"
                fill="none"
                stroke="var(--bg-elevated)"
                strokeWidth={34}
                opacity={0.45}
              />
              <circle
                cx="132"
                cy="132"
                r="68"
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth={1}
              />
              {donutArcs.map((arc) => {
                const isHot = activeSlice === arc.sector;
                const dimmed = activeSlice !== null && !isHot;
                const clickable = arc.sector !== "Others";
                return (
                  <path
                    key={arc.sector}
                    d={arc.d}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth={isHot ? 40 : 34}
                    strokeLinecap="butt"
                    opacity={dimmed ? 0.22 : 1}
                    onMouseEnter={() => setActiveSlice(arc.sector)}
                    onMouseLeave={() => setActiveSlice(null)}
                    onClick={() => clickable && onSelectSector(arc.sector)}
                    className={`transition-all duration-200 ${
                      clickable ? "cursor-pointer" : "cursor-default"
                    }`}
                  />
                );
              })}
            </svg>

            {/* Center Dynamic Focal Point */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-10">
              {focusedSlice && (
                <span
                  className="mb-1.5 h-2 w-2 rounded-full"
                  style={{ backgroundColor: focusedSlice.color }}
                />
              )}
              <span className="font-display text-[36px] sm:text-[40px] font-bold tracking-[-0.045em] leading-none tabular-nums text-[var(--text-primary)]">
                {focusedSlice
                  ? `${focusedSlice.weightPct.toFixed(1)}%`
                  : `${current.count}`}
              </span>
              <span className="mt-1.5 text-[12.5px] sm:text-[13px] font-medium text-[var(--text-secondary)] truncate max-w-full">
                {focusedSlice ? focusedSlice.shortName : "companies"}
              </span>
            </div>
          </div>

          {/* Clean 2-Column Interactive Sector Grid (Hover lights up donut, Tap opens sector!) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {donutArcs.map((arc) => {
              const clickable = arc.sector !== "Others";
              const isHot = activeSlice === arc.sector;
              return (
                <button
                  key={arc.sector}
                  type="button"
                  disabled={!clickable}
                  onMouseEnter={() => setActiveSlice(arc.sector)}
                  onMouseLeave={() => setActiveSlice(null)}
                  onClick={() => clickable && onSelectSector(arc.sector)}
                  className={`group flex items-center justify-between gap-3 rounded-[11px] border px-4 py-3 text-left transition-all duration-150 ${
                    isHot
                      ? "border-[var(--text-primary)] bg-[var(--bg-elevated)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 hover:border-[var(--border-strong)]"
                  } ${clickable ? "cursor-pointer" : "cursor-default opacity-75"}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="h-3.5 w-3.5 rounded-[4px] shrink-0"
                      style={{ backgroundColor: arc.color }}
                    />
                    <span className="truncate font-display text-[15.5px] font-semibold text-[var(--text-primary)]">
                      {arc.sector === "Others" ? "All others" : arc.shortName}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono text-[15px] font-bold tabular-nums text-[var(--text-primary)]">
                      {arc.weightPct.toFixed(1)}%
                    </span>
                    {clickable && (
                      <ArrowUpRight className="h-3.5 w-3.5 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Index Internal Health Bar (Same hushed glass language!) */}
        <div className="space-y-2 pt-1">
          <p className="text-[12.5px] font-medium text-[var(--text-muted)]">
            Inside {current.name} today
          </p>
          <SectorHealthBar
            stage1={current.stage1}
            stage2={current.stage2}
            stage3={current.stage3}
            stage4={current.stage4}
            size="lg"
          />
        </div>

        {/* Top 5 Titans Inside This Index */}
        <div className="space-y-3 border-t border-[var(--border-subtle)] pt-6">
          <div className="flex items-baseline justify-between">
            <h3 className="font-display text-[18px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              Biggest stocks inside {current.name}
            </h3>
            <span className="text-[12.5px] text-[var(--text-muted)]">% of index</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {(() => {
              const maxHoldingWeight = Math.max(1, ...current.topHoldings.map((x) => x.weightPct));
              return current.topHoldings.map((h) => {
                const relBar = Math.max(10, Math.min(100, (h.weightPct / maxHoldingWeight) * 100));
                return (
                  <Link
                    key={h.symbol}
                    href={`/stock/${h.symbol}`}
                    onClick={() => onBeforeOpenStock?.()}
                    className="obsidian-plate pressable group flex sm:flex-col items-center sm:items-stretch justify-between gap-3.5 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--border-strong)] active:scale-[0.975]"
                  >
                    <div className="flex items-start justify-between gap-2.5 min-w-0 flex-1 sm:flex-none">
                      <div className="flex items-center sm:flex-col sm:items-start gap-3 sm:gap-2.5 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1.5 overflow-hidden transition-transform duration-200 group-hover:scale-[1.04]">
                          <CompanyLogo
                            symbol={h.symbol}
                            companyName={h.companyName}
                            size="sm"
                            className="!h-full !w-full"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-display text-[14.5px] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
                            {h.shortName}
                          </p>
                          <p className="mt-0.5 font-mono text-[11.5px] text-[var(--text-muted)] tabular-nums truncate">
                            {h.symbol} · {fmtPrice(h.price)}
                          </p>
                        </div>
                      </div>

                      <span
                        aria-hidden="true"
                        className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200 group-hover:border-[var(--text-primary)] group-hover:bg-[var(--text-primary)] group-hover:text-[var(--bg-canvas)]"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-[1px] group-hover:-translate-y-[1px]" />
                      </span>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-stretch gap-2.5 sm:gap-2 shrink-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-display text-[18px] sm:text-[19px] font-bold tracking-[-0.03em] tabular-nums text-[var(--text-primary)] leading-none">
                          {h.weightPct.toFixed(1)}%
                        </span>
                        {h.rs6m !== null && (
                          <span
                            className={`hidden sm:inline font-mono text-[11px] font-semibold tabular-nums ${
                              h.rs6m >= 0 ? "text-[var(--signal-bull)]" : "text-[var(--signal-bear)]"
                            }`}
                          >
                            {fmtPct(h.rs6m, true, 0)}
                          </span>
                        )}
                      </div>

                      <div
                        className="hidden sm:block h-[3px] w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]"
                        aria-hidden="true"
                      >
                        <div
                          style={{ width: `${relBar}%` }}
                          className="h-full rounded-full bg-[var(--text-primary)] opacity-75 transition-opacity duration-200 group-hover:opacity-100"
                        />
                      </div>

                      <span
                        aria-hidden="true"
                        className="flex sm:hidden h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200 group-hover:border-[var(--text-primary)] group-hover:bg-[var(--text-primary)] group-hover:text-[var(--bg-canvas)]"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Link>
                );
              });
            })()}
          </div>
        </div>
      </div>

      {/* 2. SINGLE-INDEX ₹100 CHART (Only the selected index — clean & calm) */}
      {race && raceGeom && activeRaceRow && (
        <div className="studio-card rounded-[4px] p-5 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="block text-[12.5px] font-medium text-[var(--text-muted)]">
                ₹100 in {current.name} · {fmtShortDate(activeRaceRow.date)}
              </span>
              <div className="mt-1 flex items-baseline gap-2.5 flex-wrap">
                <span className="font-display text-[34px] sm:text-[42px] font-bold tracking-[-0.04em] leading-none tabular-nums text-[var(--text-primary)]">
                  ₹{Math.round(activeRaceRow.v)}
                </span>
                <span
                  className={`font-mono text-[14px] sm:text-[15px] font-bold tabular-nums ${
                    isPositive ? "text-[var(--signal-bull)]" : "text-[var(--signal-bear)]"
                  }`}
                >
                  {returnPct >= 0 ? `+${returnPct.toFixed(1)}%` : `${returnPct.toFixed(1)}%`}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 rounded-[9px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-1 w-full sm:w-[190px] shrink-0">
              {(["1Y", "3Y", "5Y"] as RaceRange[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRange(r);
                    setHoverIdx(null);
                  }}
                  className={`rounded-[6px] py-1.5 font-mono text-[13px] font-bold transition-colors cursor-pointer ${
                    range === r
                      ? "bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* 1:1 Measured Responsive SVG Chart */}
          <div ref={chartBoxRef} className="w-full select-none">
            <svg
              ref={svgRef}
              width={W}
              height={H}
              viewBox={`0 0 ${W} ${H}`}
              className="block w-full overflow-hidden touch-pan-y cursor-crosshair"
              onPointerMove={(e) => handleScrub(e.clientX)}
              onPointerDown={(e) => handleScrub(e.clientX)}
              onPointerLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id={`idx-area-${current.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={lineColor} stopOpacity="0.2" />
                  <stop offset="100%" stopColor={lineColor} stopOpacity="0" />
                </linearGradient>
              </defs>

              {raceGeom.yTicks.map((tick) => {
                const y = raceGeom.toY(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padL}
                      x2={W - padR}
                      y1={y}
                      y2={y}
                      stroke="var(--chart-grid)"
                      strokeWidth={1}
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="var(--chart-axis)"
                      fontSize={11.5}
                      fontFamily="var(--font-mono)"
                    >
                      ₹{tick}
                    </text>
                  </g>
                );
              })}

              {race.minV <= 100 && race.maxV >= 100 && (
                <line
                  x1={padL}
                  x2={W - padR}
                  y1={raceGeom.toY(100)}
                  y2={raceGeom.toY(100)}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                  strokeDasharray="4 4"
                />
              )}

              <path d={raceGeom.areaPath} fill={`url(#idx-area-${current.id})`} />
              <path
                d={raceGeom.linePath}
                fill="none"
                stroke={lineColor}
                strokeWidth={2.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              <circle
                cx={raceGeom.lastPt.x}
                cy={raceGeom.lastPt.y}
                r={5}
                fill={lineColor}
                stroke="var(--bg-surface)"
                strokeWidth={2}
              />

              {hoverIdx !== null && race.rows[hoverIdx] && (
                <g pointerEvents="none">
                  <line
                    x1={raceGeom.toX(hoverIdx)}
                    x2={raceGeom.toX(hoverIdx)}
                    y1={padT}
                    y2={H - padB}
                    stroke="var(--border-strong)"
                    strokeWidth={1.3}
                  />
                  <circle
                    cx={raceGeom.toX(hoverIdx)}
                    cy={raceGeom.toY(race.rows[hoverIdx].v)}
                    r={5.5}
                    fill={lineColor}
                    stroke="var(--bg-surface)"
                    strokeWidth={2}
                  />
                </g>
              )}

              {raceGeom.yearTicks.map((yt, idx) => (
                <text
                  key={yt.label}
                  x={yt.x}
                  y={H - 8}
                  textAnchor={
                    idx === 0
                      ? "start"
                      : idx === raceGeom.yearTicks.length - 1
                        ? "end"
                        : "middle"
                  }
                  fill="var(--chart-axis)"
                  fontSize={11.5}
                  fontFamily="var(--font-mono)"
                >
                  {yt.label}
                </text>
              ))}
            </svg>
          </div>
        </div>
      )}
    </section>
  );
}
