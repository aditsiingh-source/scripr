"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { fmtCroreCompact, fmtMultiple, fmtPct, fmtPrice, fmtShortDate } from "@/lib/format";
import { useScrollLock } from "@/lib/useScrollLock";
import type { MarketBaseline, SectorDossier, SectorIndexPoint } from "@/lib/sectorsTypes";
import { SectorHealthBar } from "./SectorHealthBar";

type RaceRange = "1Y" | "3Y" | "5Y";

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

export function SectorFocusSheet({
  sectors,
  sector,
  baseline,
  initialScrollTop,
  initialRange,
  onBeforeOpenStock,
  onClose,
  onSelectSector,
}: {
  sectors: SectorDossier[];
  sector: SectorDossier;
  baseline: MarketBaseline;
  initialScrollTop?: number;
  initialRange?: RaceRange;
  onBeforeOpenStock?: (sectorName: string, sheetScrollTop: number, range: RaceRange) => void;
  onClose: () => void;
  onSelectSector: (name: string) => void;
}) {
  const [range, setRange] = useState<RaceRange>(initialRange ?? "5Y");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [chartWidth, setChartWidth] = useState<number>(320);
  const [mounted, setMounted] = useState(false);

  const chartBoxRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const restoredScrollRef = useRef(false);

  const curIndex = sectors.findIndex((s) => s.name === sector.name);
  const prevSector = sectors[(curIndex - 1 + sectors.length) % sectors.length];
  const nextSector = sectors[(curIndex + 1) % sectors.length];

  useEffect(() => {
    setMounted(true);
  }, []);

  // Bulletproof iOS/Android/Desktop background scroll lock (stays locked when cycling < > sectors)
  useScrollLock(true);

  // Escape / Left / Right keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") {
        setHoverIdx(null);
        onSelectSector(prevSector.name);
      }
      if (e.key === "ArrowRight") {
        setHoverIdx(null);
        onSelectSector(nextSector.name);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onSelectSector, prevSector.name, nextSector.name]);

  // Restore exact scroll inside sheet on Back navigation; otherwise reset to top when switching sectors
  useLayoutEffect(() => {
    if (!mounted) return;
    if (!restoredScrollRef.current && initialScrollTop !== undefined && initialScrollTop > 0) {
      restoredScrollRef.current = true;
      scrollBodyRef.current?.scrollTo({ top: initialScrollTop, behavior: "instant" as ScrollBehavior });
      return;
    }
    restoredScrollRef.current = true;
    scrollBodyRef.current?.scrollTo({ top: 0 });
  }, [mounted, sector.name, initialScrollTop]);

  // Measure real CSS pixel width synchronously after portal mounts so SVG is 1:1 with zero flash
  useLayoutEffect(() => {
    if (!mounted) return;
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
  }, [mounted]);

  const race = useMemo(() => {
    const yrs = range === "1Y" ? 1 : range === "3Y" ? 3 : 5;
    const secSlice = sliceByYears(sector.series, yrs);
    if (secSlice.length < 2) return null;

    const benchMap = new Map<string, number>();
    for (const b of baseline.benchSeries) benchMap.set(b.d, b.v);

    const baseSec = secSlice[0].v || 100;
    const firstBench = benchMap.get(secSlice[0].d) ?? baseline.benchSeries[0]?.v ?? 100;

    let minV = 100;
    let maxV = 100;
    const rows = secSlice.map((pt) => {
      const secVal = (pt.v / baseSec) * 100;
      const rawB = benchMap.get(pt.d);
      const benchVal = rawB && firstBench > 0 ? (rawB / firstBench) * 100 : null;
      if (secVal < minV) minV = secVal;
      if (secVal > maxV) maxV = secVal;
      if (benchVal !== null) {
        if (benchVal < minV) minV = benchVal;
        if (benchVal > maxV) maxV = benchVal;
      }
      return { date: pt.d, secVal, benchVal };
    });

    const span = Math.max(20, maxV - minV);
    const pad = span * 0.14;
    const last = rows[rows.length - 1];
    const beating = last.benchVal !== null ? last.secVal >= last.benchVal : last.secVal >= 100;

    return {
      rows,
      minV: Math.max(0, Math.floor((minV - pad) / 10) * 10),
      maxV: Math.ceil((maxV + pad) / 10) * 10,
      last,
      beating,
    };
  }, [sector.series, baseline.benchSeries, range]);

  const isCompact = chartWidth < 520;
  const W = chartWidth;
  const H = isCompact ? 250 : 320;
  const padL = isCompact ? 40 : 50;
  const padR = isCompact ? 52 : 66;
  const padT = 16;
  const padB = 28;
  const plotW = Math.max(120, W - padL - padR);
  const plotH = H - padT - padB;

  const chartGeom = useMemo(() => {
    if (!race || race.rows.length < 2) return null;
    const ySpan = Math.max(1, race.maxV - race.minV);
    const toX = (i: number) => padL + (i / (race.rows.length - 1)) * plotW;
    const toY = (v: number) => padT + (1 - (v - race.minV) / ySpan) * plotH;

    const secPts = race.rows.map((r, i) => ({ x: toX(i), y: toY(r.secVal) }));
    const benchPts = race.rows
      .map((r, i) => (r.benchVal !== null ? { x: toX(i), y: toY(r.benchVal) } : null))
      .filter((p): p is { x: number; y: number } => p !== null);

    const secPath = buildSmoothCurve(secPts);
    const benchPath = buildSmoothCurve(benchPts);
    const lastPt = secPts[secPts.length - 1];
    const areaPath = `${secPath} L ${lastPt.x.toFixed(1)} ${(H - padB).toFixed(1)} L ${padL} ${(H - padB).toFixed(1)} Z`;

    const yTicks: number[] = [];
    const steps = isCompact ? 3 : 4;
    for (let i = 0; i <= steps; i++) {
      yTicks.push(Math.round((race.minV + (ySpan * i) / steps) / 5) * 5);
    }

    const minYearGap = isCompact ? 52 : 68;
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

    const lastBenchPt = benchPts.length > 0 ? benchPts[benchPts.length - 1] : null;
    return {
      secPts,
      secPath,
      benchPath,
      areaPath,
      lastPt,
      lastBenchPt,
      yTicks: Array.from(new Set(yTicks)),
      yearTicks,
      toY,
    };
  }, [race, W, H, padL, padR, plotW, plotH, isCompact]);

  const activePoint =
    race && hoverIdx !== null && race.rows[hoverIdx]
      ? race.rows[hoverIdx]
      : race?.last ?? null;

  const spreadRupees =
    activePoint && activePoint.benchVal !== null
      ? Math.round(activePoint.secVal - activePoint.benchVal)
      : null;

  const topMover = sector.topMomentum[0] ?? null;
  const biggestDip = sector.deepestPullbacks[0] ?? null;
  const marketPe = baseline.medianPe ?? 25;

  function handleScrub(clientX: number) {
    const svg = svgRef.current;
    if (!svg || !race || race.rows.length < 2) return;
    const rect = svg.getBoundingClientRect();
    const relX = clientX - rect.left;
    const frac = Math.max(0, Math.min(1, (relX - padL) / plotW));
    setHoverIdx(Math.round(frac * (race.rows.length - 1)));
  }

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-[4px] sm:p-5 touch-none overscroll-none"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${sector.name} sector overview`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[93dvh] sm:h-auto sm:max-h-[90vh] w-full max-w-[900px] flex-col overflow-hidden rounded-t-[22px] sm:rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] shadow-[var(--shadow-float)] touch-auto"
      >
        {/* Subtle native iOS-style mobile handle */}
        <div className="flex justify-center pt-2.5 pb-0.5 bg-[var(--bg-surface)] sm:hidden touch-none">
          <span className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
        </div>

        {/* Sticky Clean Sheet Top Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 sm:px-6 py-3.5 shrink-0 touch-none">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-[8px] px-2 py-1 text-[13.5px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>All Sectors</span>
          </button>

          <span className="font-mono text-[12px] text-[var(--text-muted)] tabular-nums">
            {curIndex + 1} / {sectors.length}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setHoverIdx(null);
                onSelectSector(prevSector.name);
              }}
              aria-label={`Previous: ${prevSector.shortName}`}
              className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setHoverIdx(null);
                onSelectSector(nextSector.name);
              }}
              aria-label={`Next: ${nextSector.shortName}`}
              className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="ml-1 flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Body — isolated overscroll-contain + safe-area bottom clearance */}
        <div
          ref={scrollBodyRef}
          className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-7 pt-5 pb-[max(2rem,env(safe-area-inset-bottom))] sm:py-6 space-y-6"
        >
          {/* Block 1: Sector Identity */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-[30px] sm:text-[42px] font-semibold tracking-[-0.045em] leading-[1.0] text-[var(--text-primary)]">
                {sector.name}
              </h2>
              <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="inline-flex items-baseline gap-1.5">
                  <strong className="font-display text-[24px] sm:text-[28px] font-bold tracking-[-0.03em] leading-none text-[var(--text-primary)] tabular-nums">
                    {sector.mcapWeightPct.toFixed(1)}%
                  </strong>
                  <span className="text-[13.5px] font-medium text-[var(--text-secondary)]">
                    of India
                  </span>
                </span>
                <span className="text-[13.5px] text-[var(--text-muted)] tabular-nums">
                  {sector.count} stocks · {fmtCroreCompact(sector.totalMarketCapCr)}
                </span>
              </div>
            </div>
            {spreadRupees !== null && (
              <span
                className={`self-start sm:self-auto rounded-[8px] px-3 py-1.5 font-mono text-[12.5px] font-bold tabular-nums ${
                  spreadRupees >= 0
                    ? "bg-[var(--teal-soft)] text-[var(--signal-bull)]"
                    : "bg-[var(--crimson-soft)] text-[var(--signal-bear)]"
                }`}
              >
                {spreadRupees >= 0
                  ? `Beat Nifty 500 by +₹${spreadRupees}`
                  : `Trailed Nifty 500 by ₹${Math.abs(spreadRupees)}`}
              </span>
            )}
          </div>

          {/* Block 2: Full-Size 1:1 Responsive ₹100 Chart */}
          {race && chartGeom && activePoint && (
            <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-baseline gap-4 flex-wrap">
                  <div>
                    <span className="block text-[11.5px] font-medium text-[var(--text-muted)]">
                      ₹100 in {sector.shortName}
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-[30px] sm:text-[36px] font-bold tracking-[-0.04em] leading-none tabular-nums text-[var(--text-primary)]">
                        ₹{Math.round(activePoint.secVal)}
                      </span>
                      <span
                        className={`font-mono text-[14px] font-bold tabular-nums ${
                          activePoint.secVal >= 100
                            ? "text-[var(--signal-bull)]"
                            : "text-[var(--signal-bear)]"
                        }`}
                      >
                        {activePoint.secVal >= 100
                          ? `+${(activePoint.secVal - 100).toFixed(0)}%`
                          : `${(activePoint.secVal - 100).toFixed(0)}%`}
                      </span>
                    </div>
                  </div>

                  <div className="border-l border-[var(--border-subtle)] pl-4">
                    <span className="block text-[11.5px] font-medium text-[var(--text-muted)]">
                      Nifty 500 · {fmtShortDate(activePoint.date)}
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-[24px] sm:text-[28px] font-bold tracking-[-0.04em] leading-none tabular-nums text-[var(--text-secondary)]">
                        {activePoint.benchVal !== null ? `₹${Math.round(activePoint.benchVal)}` : "—"}
                      </span>
                      {activePoint.benchVal !== null && (
                        <span className="font-mono text-[13px] font-semibold tabular-nums text-[var(--text-muted)]">
                          {activePoint.benchVal >= 100
                            ? `+${(activePoint.benchVal - 100).toFixed(0)}%`
                            : `${(activePoint.benchVal - 100).toFixed(0)}%`}
                        </span>
                      )}
                    </div>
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
                    <linearGradient id="sheet-race-wash" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor={race.beating ? "var(--signal-bull)" : "var(--text-primary)"}
                        stopOpacity="0.24"
                      />
                      <stop
                        offset="100%"
                        stopColor={race.beating ? "var(--signal-bull)" : "var(--text-primary)"}
                        stopOpacity="0"
                      />
                    </linearGradient>
                  </defs>

                  {chartGeom.yTicks.map((tick) => {
                    const y = chartGeom.toY(tick);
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
                      y1={chartGeom.toY(100)}
                      y2={chartGeom.toY(100)}
                      stroke="var(--border-strong)"
                      strokeWidth={1}
                      strokeDasharray="4 4"
                    />
                  )}

                  <path d={chartGeom.areaPath} fill="url(#sheet-race-wash)" />

                  {chartGeom.benchPath && (
                    <path
                      d={chartGeom.benchPath}
                      fill="none"
                      stroke="var(--text-muted)"
                      strokeWidth={1.8}
                      strokeOpacity={0.7}
                      strokeDasharray="5 4"
                    />
                  )}

                  <path
                    d={chartGeom.secPath}
                    fill="none"
                    stroke={race.beating ? "var(--signal-bull)" : "var(--text-primary)"}
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  <circle
                    cx={chartGeom.lastPt.x}
                    cy={chartGeom.lastPt.y}
                    r={5}
                    fill={race.beating ? "var(--signal-bull)" : "var(--text-primary)"}
                    stroke="var(--bg-surface)"
                    strokeWidth={2}
                  />
                  <text
                    x={chartGeom.lastPt.x + 8}
                    y={chartGeom.lastPt.y + 4.5}
                    fill={race.beating ? "var(--signal-bull)" : "var(--text-primary)"}
                    fontSize={13.5}
                    fontWeight={700}
                    fontFamily="var(--font-mono)"
                  >
                    ₹{Math.round(race.last.secVal)}
                  </text>

                  {chartGeom.lastBenchPt && race.last.benchVal !== null && (
                    <>
                      <circle
                        cx={chartGeom.lastBenchPt.x}
                        cy={chartGeom.lastBenchPt.y}
                        r={3.5}
                        fill="var(--text-muted)"
                      />
                      <text
                        x={chartGeom.lastBenchPt.x + 8}
                        y={
                          Math.abs(chartGeom.lastBenchPt.y - chartGeom.lastPt.y) < 18
                            ? chartGeom.lastPt.y +
                              (chartGeom.lastBenchPt.y >= chartGeom.lastPt.y ? 20 : -14)
                            : chartGeom.lastBenchPt.y + 4.5
                        }
                        fill="var(--text-muted)"
                        fontSize={12.5}
                        fontWeight={600}
                        fontFamily="var(--font-mono)"
                      >
                        ₹{Math.round(race.last.benchVal)}
                      </text>
                    </>
                  )}

                  {hoverIdx !== null && chartGeom.secPts[hoverIdx] && (
                    <g pointerEvents="none">
                      <line
                        x1={chartGeom.secPts[hoverIdx].x}
                        x2={chartGeom.secPts[hoverIdx].x}
                        y1={padT}
                        y2={H - padB}
                        stroke="var(--border-strong)"
                        strokeWidth={1.3}
                      />
                      <circle
                        cx={chartGeom.secPts[hoverIdx].x}
                        cy={chartGeom.secPts[hoverIdx].y}
                        r={6}
                        fill={race.beating ? "var(--signal-bull)" : "var(--text-primary)"}
                        stroke="var(--bg-surface)"
                        strokeWidth={2.2}
                      />
                    </g>
                  )}

                  {chartGeom.yearTicks.map((yt, idx) => (
                    <text
                      key={yt.label}
                      x={yt.x}
                      y={H - 8}
                      textAnchor={
                        idx === 0
                          ? "start"
                          : idx === chartGeom.yearTicks.length - 1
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

          {/* Block 3: Rising / Flat / Falling Bar (Labels INSIDE!) + 4 Essential Numbers */}
          <div className="space-y-3.5">
            <SectorHealthBar
              stage1={sector.stage1}
              stage2={sector.stage2}
              stage3={sector.stage3}
              stage4={sector.stage4}
              size="lg"
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3">
                <p className="text-[12px] text-[var(--text-muted)]">Price Tag (P/E)</p>
                <p className="mt-1 font-display text-[24px] font-bold tabular-nums text-[var(--text-primary)] leading-none">
                  {fmtMultiple(sector.medianPe)}
                </p>
                <p className="mt-1 text-[11.5px] text-[var(--text-muted)]">
                  Market {fmtMultiple(marketPe)}
                </p>
              </div>
              <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3">
                <p className="text-[12px] text-[var(--text-muted)]">ROE</p>
                <p className="mt-1 font-display text-[24px] font-bold tabular-nums text-[var(--text-primary)] leading-none">
                  {fmtPct(sector.medianRoe)}
                </p>
                <p className="mt-1 text-[11.5px] text-[var(--text-muted)]">
                  Margin {fmtPct(sector.medianMargin)}
                </p>
              </div>
              <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3">
                <p className="text-[12px] text-[var(--text-muted)]">Sales Growth</p>
                <p
                  className={`mt-1 font-display text-[24px] font-bold tabular-nums leading-none ${
                    (sector.medianRevGrowth ?? 0) >= 0
                      ? "text-[var(--signal-bull)]"
                      : "text-[var(--signal-bear)]"
                  }`}
                >
                  {fmtPct(sector.medianRevGrowth, true)}
                </p>
                <p className="mt-1 text-[11.5px] text-[var(--text-muted)]">YoY median</p>
              </div>
              <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3">
                <p className="text-[12px] text-[var(--text-muted)]">Top 3 Share</p>
                <p className="mt-1 font-display text-[24px] font-bold tabular-nums text-[var(--text-primary)] leading-none">
                  {sector.top3SharePct.toFixed(0)}%
                </p>
                <p className="mt-1 text-[11.5px] text-[var(--text-muted)]">
                  {sector.top3SharePct >= 55 ? "Top-heavy" : "Broad"}
                </p>
              </div>
            </div>
          </div>

          {/* Block 4: Top 4 Heavyweights + Top Mover / Biggest Dip */}
          <div className="space-y-3">
            <h3 className="font-display text-[18px] font-semibold text-[var(--text-primary)]">
              Top Heavyweights
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {sector.leaders.slice(0, 4).map((co, idx) => (
                <Link
                  key={co.symbol}
                  href={`/stock/${co.symbol}`}
                  onClick={() =>
                    onBeforeOpenStock?.(sector.name, scrollBodyRef.current?.scrollTop ?? 0, range)
                  }
                  className="obsidian-plate pressable group flex flex-col justify-between rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--border-strong)] active:scale-[0.975]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <div className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1.5 overflow-hidden transition-transform duration-200 group-hover:scale-[1.04]">
                          <CompanyLogo
                            symbol={co.symbol}
                            companyName={co.companyName}
                            size="sm"
                            className="!h-full !w-full"
                          />
                        </div>
                        <span className="absolute -left-1.5 -top-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono text-[9.5px] font-bold text-[var(--text-primary)]">
                          {idx + 1}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-display text-[15.5px] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
                          {co.shortName}
                        </p>
                        <p className="mt-0.5 font-mono text-[12px] text-[var(--text-secondary)] tabular-nums truncate">
                          {co.symbol} · {fmtPrice(co.price)}
                        </p>
                      </div>
                    </div>

                    <span
                      aria-hidden="true"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200 group-hover:border-[var(--text-primary)] group-hover:bg-[var(--text-primary)] group-hover:text-[var(--bg-canvas)]"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-[1px] group-hover:-translate-y-[1px]" />
                    </span>
                  </div>

                  <div className="mt-3.5 flex items-center gap-2.5">
                    <div className="h-[4px] flex-1 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                      <div
                        style={{ width: `${Math.max(5, Math.min(100, co.sectorSharePct))}%` }}
                        className="h-full rounded-full bg-[var(--text-primary)] opacity-80 transition-opacity duration-200 group-hover:opacity-100"
                      />
                    </div>
                    <span className="shrink-0 font-mono text-[11.5px] font-semibold text-[var(--text-secondary)] tabular-nums">
                      {co.sectorSharePct.toFixed(1)}%
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between font-mono text-[12px] text-[var(--text-secondary)] tabular-nums">
                    <span>P/E {fmtMultiple(co.pe)}</span>
                    <span>ROE {fmtPct(co.roe)}</span>
                    {co.rs6m !== null && (
                      <span
                        className={
                          co.rs6m >= 0 ? "text-[var(--signal-bull)] font-semibold" : "text-[var(--signal-bear)] font-semibold"
                        }
                      >
                        6M {fmtPct(co.rs6m, true, 0)}
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>

            {(topMover || biggestDip) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {topMover && (
                  <Link
                    href={`/stock/${topMover.symbol}`}
                    onClick={() =>
                      onBeforeOpenStock?.(sector.name, scrollBodyRef.current?.scrollTop ?? 0, range)
                    }
                    className="obsidian-plate pressable group flex items-center justify-between gap-2.5 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3 transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--border-strong)] active:scale-[0.975]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1.5 overflow-hidden">
                        <CompanyLogo
                          symbol={topMover.symbol}
                          companyName={topMover.companyName}
                          size="sm"
                          className="!h-full !w-full"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[var(--text-muted)]">Top 6M Mover</p>
                        <p className="truncate font-display text-[14px] font-semibold text-[var(--text-primary)]">
                          {topMover.shortName}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-[13.5px] font-bold text-[var(--signal-bull)] tabular-nums">
                        {fmtPct(topMover.rs6m, true)}
                      </span>
                      <span
                        aria-hidden="true"
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200 group-hover:border-[var(--text-primary)] group-hover:bg-[var(--text-primary)] group-hover:text-[var(--bg-canvas)]"
                      >
                        <ArrowUpRight className="h-3 w-3" />
                      </span>
                    </div>
                  </Link>
                )}
                {biggestDip && (
                  <Link
                    href={`/stock/${biggestDip.symbol}`}
                    onClick={() =>
                      onBeforeOpenStock?.(sector.name, scrollBodyRef.current?.scrollTop ?? 0, range)
                    }
                    className="obsidian-plate pressable group flex items-center justify-between gap-2.5 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3 transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--border-strong)] active:scale-[0.975]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1.5 overflow-hidden">
                        <CompanyLogo
                          symbol={biggestDip.symbol}
                          companyName={biggestDip.companyName}
                          size="sm"
                          className="!h-full !w-full"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[var(--text-muted)]">Off 52W High</p>
                        <p className="truncate font-display text-[14px] font-semibold text-[var(--text-primary)]">
                          {biggestDip.shortName}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-[13.5px] font-bold text-[var(--signal-bear)] tabular-nums">
                        {fmtPct(biggestDip.from52w)}
                      </span>
                      <span
                        aria-hidden="true"
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200 group-hover:border-[var(--text-primary)] group-hover:bg-[var(--text-primary)] group-hover:text-[var(--bg-canvas)]"
                      >
                        <ArrowUpRight className="h-3 w-3" />
                      </span>
                    </div>
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
