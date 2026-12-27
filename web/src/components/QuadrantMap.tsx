"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  GitCompareArrows,
  Pin,
  PinOff,
  RotateCcw,
} from "lucide-react";
import type { IndexStockSummary, LifecycleStageName } from "@/lib/types";
import type { WatchlistMap } from "@/lib/watchlist";
import {
  fmtCroreCompact,
  fmtMultiple,
  fmtPct,
  fmtPrice,
  LIFECYCLE_BADGE,
  weinsteinBadge,
} from "@/lib/format";
import { RATING_CATEGORIES } from "@/lib/ratings";

type PresetId = "trend-momentum" | "value-quality" | "yield-trend";
type ColorMode = "weinstein" | "lifecycle";

interface AxisConfig {
  label: string;
  shortLabel: string;
  min: number;
  max: number;
  pivot: number;
  ticks: number[];
  formatTick: (v: number) => string;
  sqrtScale?: boolean;
  note?: string;
}

interface PresetConfig {
  id: PresetId;
  label: string;
  shortLabel: string;
  subtitle: string;
  x: AxisConfig;
  y: AxisConfig;
  quadrants: {
    tl: { title: string; hint: string };
    tr: { title: string; hint: string };
    bl: { title: string; hint: string };
    br: { title: string; hint: string };
  };
  getX: (s: IndexStockSummary) => number | null;
  getY: (s: IndexStockSummary) => number | null;
}

const PRESETS: PresetConfig[] = [
  {
    id: "trend-momentum",
    label: "Trend × Momentum",
    shortLabel: "Trend × Mom.",
    subtitle: "6M relative strength vs Nifty against distance from 30-week moving average",
    x: {
      label: "6M Relative Strength vs Nifty (%)",
      shortLabel: "6M RS vs Nifty",
      min: -38,
      max: 54,
      pivot: 0,
      ticks: [-30, -15, 0, 15, 30, 45],
      formatTick: (v) => (v > 0 ? `+${v}%` : `${v}%`),
    },
    y: {
      label: "Distance from 30-Wk MA (%)",
      shortLabel: "vs 30W MA",
      min: -23,
      max: 26,
      pivot: 0,
      ticks: [-20, -10, 0, 10, 20],
      formatTick: (v) => (v > 0 ? `+${v}%` : `${v}%`),
    },
    quadrants: {
      tr: { title: "Leaders", hint: "Outperforming · Above 30W" },
      tl: { title: "Emerging", hint: "Turning up · Above 30W" },
      br: { title: "Fading", hint: "Leading 6M · Below 30W" },
      bl: { title: "Laggards", hint: "Trailing · Below 30W" },
    },
    getX: (s) => s.rs_6m_vs_nifty_pct,
    getY: (s) => s.ma30w_pct_diff,
  },
  {
    id: "value-quality",
    label: "Value × Quality",
    shortLabel: "Value × Qual.",
    subtitle: "Trailing P/E multiple against Return on Equity (outliers pinned to edge)",
    x: {
      label: "Trailing P/E Ratio (x)",
      shortLabel: "Trailing P/E",
      min: 0,
      max: 100,
      pivot: 30,
      ticks: [0, 15, 30, 50, 75, 100],
      formatTick: (v) => (v >= 100 ? "100x+" : `${v}x`),
      note: "capped at 100x",
    },
    y: {
      label: "Return on Equity (%)",
      shortLabel: "ROE",
      min: -12,
      max: 65,
      pivot: 15,
      ticks: [-10, 0, 15, 30, 45, 60],
      formatTick: (v) => `${v}%`,
      note: "capped -12% to 65%",
    },
    quadrants: {
      tl: { title: "Bargains", hint: "Lower P/E · High ROE" },
      tr: { title: "Compounders", hint: "Richer P/E · High ROE" },
      bl: { title: "Value Traps", hint: "Lower P/E · Lower ROE" },
      br: { title: "Pricey", hint: "Richer P/E · Lower ROE" },
    },
    getX: (s) => s.trailing_pe,
    getY: (s) => s.roe_pct,
  },
  {
    id: "yield-trend",
    label: "Yield × Trend",
    shortLabel: "Yield × Trend",
    subtitle: "Dividend yield against 30-week trend strength (sqrt X scale spreads 0–5% zone)",
    x: {
      label: "Dividend Yield (%)",
      shortLabel: "Div. Yield",
      min: 0,
      max: 22,
      pivot: 2.0,
      ticks: [0, 0.5, 1.5, 3, 6, 12, 20],
      formatTick: (v) => `${v}%`,
      sqrtScale: true,
      note: "sqrt scale",
    },
    y: {
      label: "Distance from 30-Wk MA (%)",
      shortLabel: "vs 30W MA",
      min: -23,
      max: 26,
      pivot: 0,
      ticks: [-20, -10, 0, 10, 20],
      formatTick: (v) => (v > 0 ? `+${v}%` : `${v}%`),
    },
    quadrants: {
      tr: { title: "Income Leaders", hint: "Higher yield · Above 30W" },
      tl: { title: "Growth Runners", hint: "Lower yield · Above 30W" },
      br: { title: "Yield Cushions", hint: "Higher yield · Below 30W" },
      bl: { title: "Resetting", hint: "Lower yield · Below 30W" },
    },
    getX: (s) => s.dividend_yield_pct,
    getY: (s) => s.ma30w_pct_diff,
  },
];

const WEINSTEIN_COLORS: Record<number, { color: string; label: string; short: string }> = {
  2: { color: "var(--teal)", label: "Stage 2 · Advancing", short: "S2 Advancing" },
  1: { color: "var(--ochre)", label: "Stage 1 · Basing", short: "S1 Basing" },
  3: { color: "var(--accent)", label: "Stage 3 · Topping", short: "S3 Topping" },
  4: { color: "var(--crimson)", label: "Stage 4 · Declining", short: "S4 Declining" },
};

const LIFECYCLE_COLORS: Record<LifecycleStageName, { color: string; short: string }> = {
  Startup: { color: "var(--indigo)", short: "Startup" },
  "Hyper Growth": { color: "var(--accent)", short: "Hyper Growth" },
  "Operating Leverage": { color: "var(--teal)", short: "Op. Leverage" },
  "Capital Return": { color: "var(--ochre)", short: "Cap. Return" },
  Decline: { color: "var(--crimson)", short: "Decline" },
};

function computeConviction(entry: WatchlistMap[string] | undefined): {
  score: number | null;
  count: number;
} {
  const ratings = entry?.ratings;
  if (!ratings) return { score: null, count: 0 };
  const vals = RATING_CATEGORIES.map((c) => ratings[c.key]).filter(
    (v): v is number => typeof v === "number" && v >= 1 && v <= 5
  );
  if (vals.length === 0) return { score: null, count: 0 };
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  return { score: Math.round((avg / 5) * 100), count: vals.length };
}

function getStockColor(s: IndexStockSummary, mode: ColorMode): string {
  if (mode === "weinstein") {
    return WEINSTEIN_COLORS[s.weinstein_stage_number ?? 0]?.color ?? "var(--text-muted)";
  }
  return LIFECYCLE_COLORS[s.lifecycle_stage]?.color ?? "var(--text-muted)";
}

function getGroupKey(s: IndexStockSummary, mode: ColorMode): string {
  if (mode === "weinstein") return String(s.weinstein_stage_number ?? 0);
  return s.lifecycle_stage;
}

function shortCompanyName(name: string): string {
  return name
    .replace(/\bLimited\b\.?/gi, "")
    .replace(/\bLtd\.?(?=\s|$)/gi, "")
    .replace(/\bCorporation\b/gi, "Corp")
    .replace(/\bIndustries\b/gi, "Ind.")
    .replace(/\bEnterprises\b/gi, "Ent.")
    .replace(/\bInternational\b/gi, "Intl.")
    .replace(/\s+/g, " ")
    .trim();
}

const CHART_W = 820;
const CHART_H = 480;
const PAD = { top: 28, right: 32, bottom: 48, left: 58 };
const PLOT_W = CHART_W - PAD.left - PAD.right;
const PLOT_H = CHART_H - PAD.top - PAD.bottom;

function mapLinear(val: number, min: number, max: number, outMin: number, outMax: number): number {
  const ratio = (val - min) / (max - min);
  return outMin + ratio * (outMax - outMin);
}

function mapAxisX(val: number, axis: AxisConfig): number {
  const clamped = Math.max(axis.min, Math.min(axis.max, val));
  if (axis.sqrtScale) {
    const sMin = Math.sqrt(Math.max(0, axis.min));
    const sMax = Math.sqrt(Math.max(0, axis.max));
    const sVal = Math.sqrt(Math.max(0, clamped));
    return mapLinear(sVal, sMin, sMax, PAD.left, PAD.left + PLOT_W);
  }
  return mapLinear(clamped, axis.min, axis.max, PAD.left, PAD.left + PLOT_W);
}

function mapAxisY(val: number, axis: AxisConfig): number {
  const clamped = Math.max(axis.min, Math.min(axis.max, val));
  return mapLinear(clamped, axis.min, axis.max, PAD.top + PLOT_H, PAD.top);
}

function bucketStampStyle(bucket: "buy" | "watch" | "pass"): React.CSSProperties {
  if (bucket === "buy") {
    return {
      borderColor: "var(--teal)",
      backgroundColor: "var(--teal-soft)",
      color: "var(--teal)",
    };
  }
  if (bucket === "watch") {
    return {
      borderColor: "var(--ochre)",
      backgroundColor: "var(--ochre-soft)",
      color: "var(--ochre)",
    };
  }
  return {
    borderColor: "var(--border-subtle)",
    backgroundColor: "var(--bg-surface)",
    color: "var(--text-muted)",
  };
}

interface QuadrantMapProps {
  stocks: IndexStockSummary[];
  filteredSymbols?: Set<string>;
  watchlist: WatchlistMap;
  hydrated: boolean;
}

export function QuadrantMap({ stocks, filteredSymbols, watchlist, hydrated }: QuadrantMapProps) {
  const [presetId, setPresetId] = useState<PresetId>("trend-momentum");
  const [colorMode, setColorMode] = useState<ColorMode>("weinstein");
  const [highlightGroup, setHighlightGroup] = useState<string | null>(null);
  const [hoveredSymbol, setHoveredSymbol] = useState<string | null>(null);
  const [pinnedSymbol, setPinnedSymbol] = useState<string | null>(null);

  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];

  const mcapRank = useMemo(() => {
    const sorted = [...stocks].sort((a, b) => (b.market_cap_cr ?? 0) - (a.market_cap_cr ?? 0));
    const map = new Map<string, number>();
    sorted.forEach((s, i) => map.set(s.symbol, i + 1));
    return map;
  }, [stocks]);

  const defaultSymbol = useMemo(() => {
    const stage2Top = [...stocks]
      .filter((s) => s.weinstein_stage_number === 2)
      .sort((a, b) => (b.market_cap_cr ?? 0) - (a.market_cap_cr ?? 0))[0];
    return stage2Top?.symbol ?? stocks[0]?.symbol ?? "";
  }, [stocks]);

  const topLabelSymbols = useMemo(() => {
    const topByCap = [...stocks]
      .sort((a, b) => (b.market_cap_cr ?? 0) - (a.market_cap_cr ?? 0))
      .slice(0, 7)
      .map((s) => s.symbol);
    const extremes = [...stocks]
      .filter((s) => preset.getX(s) != null && preset.getY(s) != null)
      .sort((a, b) => (preset.getX(b) ?? 0) - (preset.getX(a) ?? 0));
    const set = new Set<string>(topByCap);
    if (extremes[0]) set.add(extremes[0].symbol);
    if (extremes[extremes.length - 1]) set.add(extremes[extremes.length - 1].symbol);
    return set;
  }, [stocks, preset]);

  const activeSymbol = pinnedSymbol ?? hoveredSymbol ?? defaultSymbol;
  const activeStock = useMemo(
    () => stocks.find((s) => s.symbol === activeSymbol) ?? stocks[0],
    [stocks, activeSymbol]
  );

  const { minCapSqrt, maxCapSqrt } = useMemo(() => {
    const caps = stocks
      .map((s) => Math.sqrt(Math.max(1, s.market_cap_cr ?? 100000)))
      .filter((n) => Number.isFinite(n));
    return {
      minCapSqrt: Math.min(...caps, 300),
      maxCapSqrt: Math.max(...caps, 1200),
    };
  }, [stocks]);

  const plotted = useMemo(() => {
    return stocks
      .map((s) => {
        const rawX = preset.getX(s);
        const rawY = preset.getY(s);
        const missingX = rawX === null || rawX === undefined || Number.isNaN(rawX);
        const missingY = rawY === null || rawY === undefined || Number.isNaN(rawY);
        const clampedX =
          !missingX && (rawX < preset.x.min || rawX > preset.x.max);
        const clampedY =
          !missingY && (rawY < preset.y.min || rawY > preset.y.max);

        const plotXVal = missingX ? preset.x.max : rawX;
        const plotYVal = missingY ? preset.y.min : rawY;

        const cx = mapAxisX(plotXVal, preset.x);
        const cy = mapAxisY(plotYVal, preset.y);

        const capRatio =
          (Math.sqrt(Math.max(1, s.market_cap_cr ?? 100000)) - minCapSqrt) /
          Math.max(1, maxCapSqrt - minCapSqrt);
        const r = 7.5 + capRatio * 15.5;

        return {
          stock: s,
          cx,
          cy,
          r,
          rawX,
          rawY,
          missingX,
          missingY,
          clamped: clampedX || clampedY || missingX || missingY,
          color: getStockColor(s, colorMode),
          groupKey: getGroupKey(s, colorMode),
        };
      })
      .sort((a, b) => b.r - a.r); // smaller bubbles render on top so every stock stays reachable!
  }, [stocks, preset, minCapSqrt, maxCapSqrt, colorMode]);

  const legendItems = useMemo(() => {
    if (colorMode === "weinstein") {
      return [2, 1, 3, 4].map((stage) => ({
        key: String(stage),
        color: WEINSTEIN_COLORS[stage].color,
        label: WEINSTEIN_COLORS[stage].short,
        count: stocks.filter((s) => s.weinstein_stage_number === stage).length,
      }));
    }
    const order: LifecycleStageName[] = [
      "Hyper Growth",
      "Operating Leverage",
      "Capital Return",
      "Decline",
    ];
    return order
      .map((stage) => ({
        key: stage,
        color: LIFECYCLE_COLORS[stage].color,
        label: LIFECYCLE_COLORS[stage].short,
        count: stocks.filter((s) => s.lifecycle_stage === stage).length,
      }))
      .filter((item) => item.count > 0);
  }, [colorMode, stocks]);

  const pivotX = mapAxisX(preset.x.pivot, preset.x);
  const pivotY = mapAxisY(preset.y.pivot, preset.y);

  const activePoint = plotted.find((p) => p.stock.symbol === activeStock?.symbol);
  const activeEntry = hydrated && activeStock ? watchlist[activeStock.symbol] : undefined;
  const activeConviction = computeConviction(activeEntry);

  const comparePartner = useMemo(() => {
    if (!activeStock) return "ICICIBANK";
    const sameSector = stocks.find(
      (s) => s.symbol !== activeStock.symbol && s.nse_industry === activeStock.nse_industry
    );
    if (sameSector) return sameSector.symbol;
    return activeStock.symbol === "HDFCBANK" ? "ICICIBANK" : "HDFCBANK";
  }, [stocks, activeStock]);

  const filterActive = filteredSymbols !== undefined && filteredSymbols.size < stocks.length;

  return (
    <section
      aria-label="Nifty 50 Interactive Quadrant Map"
      className="rounded-[4px] border overflow-hidden transition-colors"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      {/* Controls Header */}
      <div
        className="flex flex-col gap-3 border-b px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        {/* Preset Switcher */}
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Axis presets">
          {PRESETS.map((p) => {
            const active = p.id === presetId;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setPresetId(p.id);
                }}
                className="min-h-[34px] rounded-full border px-3.5 py-1.5 text-xs font-semibold tracking-tight transition-all cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: active ? "var(--text-primary)" : "var(--bg-elevated)",
                  color: active ? "var(--bg-surface)" : "var(--text-secondary)",
                  borderColor: active ? "var(--text-primary)" : "var(--border-subtle)",
                }}
              >
                <span className="hidden sm:inline">{p.label}</span>
                <span className="sm:hidden">{p.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Color Mode Toggle + Subtle Legend Note */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <div
            className="inline-flex items-center rounded-full border p-0.5"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
            }}
          >
            {(
              [
                { id: "weinstein", label: "Weinstein" },
                { id: "lifecycle", label: "Lifecycle" },
              ] as const
            ).map((opt) => {
              const active = colorMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setColorMode(opt.id);
                    setHighlightGroup(null);
                  }}
                  className="rounded-full px-3 py-1 text-[11px] font-semibold transition-all cursor-pointer"
                  style={{
                    backgroundColor: active ? "var(--bg-surface)" : "transparent",
                    color: active ? "var(--text-primary)" : "var(--text-muted)",
                    boxShadow: active ? "0 1px 2px rgba(0,0,0,0.08)" : "none",
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span
            className="hidden sm:inline-block text-[11px] font-mono"
            style={{ color: "var(--text-muted)" }}
          >
            50 stocks · sized by mkt cap
          </span>
        </div>
      </div>

      {/* Main Split: Bubble Atlas Canvas + Live Spotlight Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* SVG Map Canvas */}
        <div className="relative lg:col-span-8 xl:col-span-8 flex flex-col justify-between">
          <div className="px-4 pt-3 pb-1 sm:px-5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {preset.subtitle}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {legendItems.map((item) => {
                const isActive = highlightGroup === item.key;
                const isDimmed = highlightGroup !== null && !isActive;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setHighlightGroup(isActive ? null : item.key)}
                    className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-all cursor-pointer"
                    style={{
                      borderColor: isActive ? item.color : "var(--border-subtle)",
                      backgroundColor: isActive ? "var(--bg-elevated)" : "transparent",
                      color: isDimmed ? "var(--text-muted)" : "var(--text-secondary)",
                      opacity: isDimmed ? 0.5 : 1,
                    }}
                    title="Tap to isolate this group"
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span>{item.label}</span>
                    <span className="font-mono opacity-75">{item.count}</span>
                  </button>
                );
              })}
              {highlightGroup && (
                <button
                  type="button"
                  onClick={() => setHighlightGroup(null)}
                  className="inline-flex items-center gap-1 text-[10.5px] px-1.5 py-0.5 cursor-pointer"
                  style={{ color: "var(--text-muted)" }}
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          <div className="relative w-full px-1 pb-2 sm:px-3">
            <svg
              viewBox={`0 0 ${CHART_W} ${CHART_H}`}
              className="w-full h-auto select-none block"
              role="img"
              aria-label={`Bubble scatter map showing 50 Nifty stocks on ${preset.label}`}
              onClick={(e) => {
                if (e.target === e.currentTarget) setPinnedSymbol(null);
              }}
            >
              {/* Soft quadrant background washes */}
              <rect
                x={PAD.left}
                y={PAD.top}
                width={Math.max(0, pivotX - PAD.left)}
                height={Math.max(0, pivotY - PAD.top)}
                fill="var(--indigo, #1D3C5E)"
                fillOpacity="0.025"
              />
              <rect
                x={pivotX}
                y={PAD.top}
                width={Math.max(0, PAD.left + PLOT_W - pivotX)}
                height={Math.max(0, pivotY - PAD.top)}
                fill="var(--teal, #0F6E56)"
                fillOpacity="0.045"
              />
              <rect
                x={PAD.left}
                y={pivotY}
                width={Math.max(0, pivotX - PAD.left)}
                height={Math.max(0, PAD.top + PLOT_H - pivotY)}
                fill="var(--accent, #D14D28)"
                fillOpacity="0.025"
              />
              <rect
                x={pivotX}
                y={pivotY}
                width={Math.max(0, PAD.left + PLOT_W - pivotX)}
                height={Math.max(0, PAD.top + PLOT_H - pivotY)}
                fill="var(--ochre, #B47B1E)"
                fillOpacity="0.025"
              />

              {/* Subtle grid ticks */}
              {preset.x.ticks.map((tick) => {
                const tx = mapAxisX(tick, preset.x);
                const isPivot = tick === preset.x.pivot;
                return (
                  <g key={`x-${tick}`}>
                    <line
                      x1={tx}
                      y1={PAD.top}
                      x2={tx}
                      y2={PAD.top + PLOT_H}
                      stroke="var(--border-subtle)"
                      strokeWidth={isPivot ? 1.2 : 0.75}
                      strokeDasharray={isPivot ? "4 4" : undefined}
                      opacity={isPivot ? 0.9 : 0.55}
                    />
                    <text
                      x={tx}
                      y={PAD.top + PLOT_H + 17}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontFamily="var(--font-jetbrains), monospace"
                      fill="var(--text-muted)"
                    >
                      {preset.x.formatTick(tick)}
                    </text>
                  </g>
                );
              })}

              {preset.y.ticks.map((tick) => {
                const ty = mapAxisY(tick, preset.y);
                const isPivot = tick === preset.y.pivot;
                return (
                  <g key={`y-${tick}`}>
                    <line
                      x1={PAD.left}
                      y1={ty}
                      x2={PAD.left + PLOT_W}
                      y2={ty}
                      stroke="var(--border-subtle)"
                      strokeWidth={isPivot ? 1.2 : 0.75}
                      strokeDasharray={isPivot ? "4 4" : undefined}
                      opacity={isPivot ? 0.9 : 0.55}
                    />
                    <text
                      x={PAD.left - 8}
                      y={ty + 3.5}
                      textAnchor="end"
                      fontSize="10.5"
                      fontFamily="var(--font-jetbrains), monospace"
                      fill="var(--text-muted)"
                    >
                      {preset.y.formatTick(tick)}
                    </text>
                  </g>
                );
              })}

              {/* Pivot hairlines */}
              <line
                x1={pivotX}
                y1={PAD.top}
                x2={pivotX}
                y2={PAD.top + PLOT_H}
                stroke="var(--text-muted)"
                strokeWidth="1"
                strokeDasharray="4 4"
                opacity="0.55"
              />
              <line
                x1={PAD.left}
                y1={pivotY}
                x2={PAD.left + PLOT_W}
                y2={pivotY}
                stroke="var(--text-muted)"
                strokeWidth="1"
                strokeDasharray="4 4"
                opacity="0.55"
              />

              {/* Outer hairline frame */}
              <rect
                x={PAD.left}
                y={PAD.top}
                width={PLOT_W}
                height={PLOT_H}
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth="1"
              />

              {/* Editorial serif quadrant labels */}
              <g pointerEvents="none">
                <text
                  x={PAD.left + 12}
                  y={PAD.top + 22}
                  fontSize="14"
                  fontStyle="italic"
                  fontFamily="var(--font-fraunces), Georgia, serif"
                  fill="var(--text-secondary)"
                  opacity="0.72"
                >
                  {preset.quadrants.tl.title}
                </text>
                <text
                  x={PAD.left + 12}
                  y={PAD.top + 35}
                  fontSize="9.5"
                  fontFamily="var(--font-jakarta), sans-serif"
                  fill="var(--text-muted)"
                  opacity="0.7"
                >
                  {preset.quadrants.tl.hint}
                </text>

                <text
                  x={PAD.left + PLOT_W - 12}
                  y={PAD.top + 22}
                  textAnchor="end"
                  fontSize="14"
                  fontStyle="italic"
                  fontFamily="var(--font-fraunces), Georgia, serif"
                  fill="var(--teal, #0F6E56)"
                  opacity="0.82"
                >
                  {preset.quadrants.tr.title}
                </text>
                <text
                  x={PAD.left + PLOT_W - 12}
                  y={PAD.top + 35}
                  textAnchor="end"
                  fontSize="9.5"
                  fontFamily="var(--font-jakarta), sans-serif"
                  fill="var(--text-muted)"
                  opacity="0.75"
                >
                  {preset.quadrants.tr.hint}
                </text>

                <text
                  x={PAD.left + 12}
                  y={PAD.top + PLOT_H - 19}
                  fontSize="14"
                  fontStyle="italic"
                  fontFamily="var(--font-fraunces), Georgia, serif"
                  fill="var(--accent, #D14D28)"
                  opacity="0.72"
                >
                  {preset.quadrants.bl.title}
                </text>
                <text
                  x={PAD.left + 12}
                  y={PAD.top + PLOT_H - 7}
                  fontSize="9.5"
                  fontFamily="var(--font-jakarta), sans-serif"
                  fill="var(--text-muted)"
                  opacity="0.7"
                >
                  {preset.quadrants.bl.hint}
                </text>

                <text
                  x={PAD.left + PLOT_W - 12}
                  y={PAD.top + PLOT_H - 19}
                  textAnchor="end"
                  fontSize="14"
                  fontStyle="italic"
                  fontFamily="var(--font-fraunces), Georgia, serif"
                  fill="var(--ochre, #B47B1E)"
                  opacity="0.78"
                >
                  {preset.quadrants.br.title}
                </text>
                <text
                  x={PAD.left + PLOT_W - 12}
                  y={PAD.top + PLOT_H - 7}
                  textAnchor="end"
                  fontSize="9.5"
                  fontFamily="var(--font-jakarta), sans-serif"
                  fill="var(--text-muted)"
                  opacity="0.75"
                >
                  {preset.quadrants.br.hint}
                </text>
              </g>

              {/* Axis titles */}
              <text
                x={PAD.left + PLOT_W / 2}
                y={CHART_H - 11}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fontFamily="var(--font-jakarta), sans-serif"
                fill="var(--text-secondary)"
              >
                {preset.x.label}
                {preset.x.note ? ` · ${preset.x.note}` : ""}
              </text>
              <text
                transform={`translate(16, ${PAD.top + PLOT_H / 2}) rotate(-90)`}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fontFamily="var(--font-jakarta), sans-serif"
                fill="var(--text-secondary)"
              >
                {preset.y.label}
                {preset.y.note ? ` · ${preset.y.note}` : ""}
              </text>

              {/* Active stock tracking crosshairs */}
              {activePoint && (
                <g pointerEvents="none" opacity="0.5">
                  <line
                    x1={activePoint.cx}
                    y1={activePoint.cy}
                    x2={activePoint.cx}
                    y2={PAD.top + PLOT_H}
                    stroke="var(--text-primary)"
                    strokeWidth="0.9"
                    strokeDasharray="2.5 3"
                  />
                  <line
                    x1={PAD.left}
                    y1={activePoint.cy}
                    x2={activePoint.cx}
                    y2={activePoint.cy}
                    stroke="var(--text-primary)"
                    strokeWidth="0.9"
                    strokeDasharray="2.5 3"
                  />
                </g>
              )}

              {/* 50 Stock Bubbles with smooth glide transitions */}
              {plotted.map((pt) => {
                const { stock, cx, cy, r, color, groupKey, clamped } = pt;
                const isSelected = activeStock?.symbol === stock.symbol;
                const isPinned = pinnedSymbol === stock.symbol;
                const matchesFilter = !filterActive || filteredSymbols?.has(stock.symbol);
                const matchesGroup = !highlightGroup || highlightGroup === groupKey;
                const dimmed = !matchesFilter || !matchesGroup;
                const savedBucket = hydrated ? watchlist[stock.symbol]?.bucket : null;
                const showLabel =
                  isSelected ||
                  (topLabelSymbols.has(stock.symbol) && !dimmed) ||
                  (filterActive && matchesFilter && (filteredSymbols?.size ?? 50) <= 10);

                return (
                  <g
                    key={stock.symbol}
                    style={{
                      transform: `translate(${cx}px, ${cy}px)`,
                      transition:
                        "transform 520ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease",
                      opacity: isSelected ? 1 : dimmed ? 0.16 : 0.92,
                      cursor: "pointer",
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={`${stock.company_name} (${stock.symbol})`}
                    onMouseEnter={() => {
                      if (!pinnedSymbol) setHoveredSymbol(stock.symbol);
                    }}
                    onMouseLeave={() => {
                      if (!pinnedSymbol) setHoveredSymbol(null);
                    }}
                    onFocus={() => setHoveredSymbol(stock.symbol)}
                    onClick={() => {
                      setPinnedSymbol((prev) =>
                        prev === stock.symbol ? null : stock.symbol
                      );
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setPinnedSymbol((prev) =>
                          prev === stock.symbol ? null : stock.symbol
                        );
                      }
                    }}
                  >
                    {/* Generous invisible hit circle for mobile touch */}
                    <circle r={Math.max(r + 6, 17)} fill="transparent" />

                    {/* Selection / Pin Halo */}
                    {isSelected && (
                      <circle
                        r={r + 5}
                        fill="none"
                        stroke={isPinned ? "var(--accent, #D14D28)" : "var(--text-primary)"}
                        strokeWidth={isPinned ? 2 : 1.4}
                        strokeDasharray={isPinned ? undefined : "3 2.5"}
                        opacity="0.9"
                      />
                    )}

                    {/* Main Bubble */}
                    <circle
                      r={r}
                      fill={color}
                      fillOpacity={isSelected ? 0.95 : 0.72}
                      stroke={savedBucket === "buy" ? "var(--text-primary)" : "var(--bg-surface)"}
                      strokeWidth={isSelected ? 2 : savedBucket === "buy" ? 1.6 : 1.1}
                      strokeDasharray={clamped ? "2.5 1.8" : undefined}
                      style={{ transition: "fill 220ms ease, fill-opacity 180ms ease" }}
                    />

                    {/* Inner highlight dot for Buy-bucket picks */}
                    {savedBucket === "buy" && (
                      <circle r={2.5} fill="var(--bg-surface)" pointerEvents="none" />
                    )}

                    {/* Smart Ticker Label */}
                    {showLabel && (
                      <text
                        y={cy < PAD.top + 38 ? r + 12 : -(r + 5)}
                        textAnchor="middle"
                        fontSize={isSelected ? "10.5" : "8.8"}
                        fontWeight={isSelected ? "700" : "600"}
                        fontFamily="var(--font-jetbrains), monospace"
                        fill="var(--text-primary)"
                        stroke="var(--bg-surface)"
                        strokeWidth="3.2"
                        paintOrder="stroke fill"
                        pointerEvents="none"
                      >
                        {stock.symbol}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Live Spotlight Panel */}
        <aside
          aria-live="polite"
          className="lg:col-span-4 xl:col-span-4 border-t lg:border-t-0 lg:border-l p-4 sm:p-5 flex flex-col justify-between gap-4"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-elevated)",
          }}
        >
          {activeStock && (
            <>
              <div className="space-y-4">
                {/* Spotlight Top Status Bar */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="text-[10.5px] font-mono uppercase tracking-wider font-semibold"
                      style={{ color: "var(--accent, #D14D28)" }}
                    >
                      Live Spotlight
                    </span>
                    <span
                      className="text-[10px] font-mono px-1.5 py-0.5 rounded border shrink-0"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--text-muted)",
                      }}
                    >
                      #{mcapRank.get(activeStock.symbol) ?? "—"} Cap
                    </span>
                  </div>

                  {pinnedSymbol ? (
                    <button
                      type="button"
                      onClick={() => setPinnedSymbol(null)}
                      className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium cursor-pointer transition-colors"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--text-secondary)",
                      }}
                      title="Unpin spotlight to follow hover"
                    >
                      <PinOff className="h-3 w-3" />
                      Pinned
                    </button>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1 text-[10px] font-mono"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <Pin className="h-2.5 w-2.5" />
                      Tap bubble to pin
                    </span>
                  )}
                </div>

                {/* Company Identity & Price */}
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="font-mono text-xs font-bold tracking-tight"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {activeStock.symbol}
                        </span>
                        {activeEntry?.bucket && (
                          <span
                            className="rounded-full border px-2 py-0.5 text-[9.5px] font-mono font-bold uppercase tracking-wider"
                            style={bucketStampStyle(activeEntry.bucket)}
                          >
                            {activeEntry.bucket}
                          </span>
                        )}
                      </div>
                      <h3
                        className="font-display text-xl sm:text-2xl leading-tight font-semibold mt-0.5 truncate"
                        style={{ color: "var(--text-primary)" }}
                        title={activeStock.company_name}
                      >
                        {shortCompanyName(activeStock.company_name)}
                      </h3>
                      <p
                        className="text-[11.5px] mt-0.5 truncate"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {activeStock.nse_industry} · {fmtCroreCompact(activeStock.market_cap_cr)}
                      </p>
                    </div>

                    {/* Conviction Ring */}
                    <div className="shrink-0 flex flex-col items-center">
                      <MiniConvictionRing
                        score={activeConviction.score}
                        count={activeConviction.count}
                        size={46}
                      />
                    </div>
                  </div>

                  {/* Price row */}
                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <span
                      className="font-display text-2xl sm:text-3xl font-semibold tabular-nums tracking-tight"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {fmtPrice(activeStock.current_price)}
                    </span>
                    <span
                      className="text-xs font-mono tabular-nums"
                      style={{
                        color:
                          (activeStock.pct_from_52w_high ?? 0) >= -5
                            ? "var(--teal, #0F6E56)"
                            : "var(--text-muted)",
                      }}
                    >
                      {fmtPct(activeStock.pct_from_52w_high, true, 1)} vs 52W hi
                    </span>
                  </div>
                </div>

                {/* Dual Stage Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {(() => {
                    const wb = weinsteinBadge(activeStock.weinstein_stage_number);
                    const lb = LIFECYCLE_BADGE[activeStock.lifecycle_stage];
                    return (
                      <>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${wb.bg} ${wb.text} ${wb.ring}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${wb.dot}`} />
                          {wb.short}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${lb.bg} ${lb.text} ${lb.ring}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${lb.dot}`} />
                          {activeStock.lifecycle_stage}
                        </span>
                      </>
                    );
                  })()}
                </div>

                {/* Outlier Note if pinned */}
                {activePoint?.clamped && (
                  <p
                    className="rounded-[4px] border px-2.5 py-1.5 text-[11px] leading-snug"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    Dashed bubble is pinned to the axis edge so the other 49 stocks stay readable. Exact metrics below.
                  </p>
                )}

                {/* KPI Grid */}
                <div
                  className="grid grid-cols-3 rounded-[4px] border overflow-hidden"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-surface)",
                  }}
                >
                  <SpotlightMetric
                    label={activeStock.is_financial ? "P/B" : "P/E"}
                    value={
                      activeStock.is_financial
                        ? fmtMultiple(activeStock.price_to_book)
                        : fmtMultiple(activeStock.trailing_pe)
                    }
                    borderRight
                    borderBottom
                  />
                  <SpotlightMetric
                    label="ROE"
                    value={fmtPct(activeStock.roe_pct, false, 1)}
                    tone={
                      (activeStock.roe_pct ?? 0) >= 18
                        ? "teal"
                        : (activeStock.roe_pct ?? 0) < 0
                        ? "crimson"
                        : undefined
                    }
                    borderRight
                    borderBottom
                  />
                  <SpotlightMetric
                    label="6M RS"
                    value={fmtPct(activeStock.rs_6m_vs_nifty_pct, true, 1)}
                    tone={
                      (activeStock.rs_6m_vs_nifty_pct ?? 0) >= 0 ? "teal" : "crimson"
                    }
                    borderBottom
                  />
                  <SpotlightMetric
                    label="30W MA"
                    value={fmtPct(activeStock.ma30w_pct_diff, true, 1)}
                    tone={
                      (activeStock.ma30w_pct_diff ?? 0) >= 0 ? "teal" : "crimson"
                    }
                    borderRight
                  />
                  <SpotlightMetric
                    label="Div Yield"
                    value={fmtPct(activeStock.dividend_yield_pct, false, 1)}
                    borderRight
                  />
                  <SpotlightMetric
                    label="RSI (14)"
                    value={
                      activeStock.rsi14 != null
                        ? activeStock.rsi14.toFixed(0)
                        : fmtMultiple(activeStock.price_to_book)
                    }
                    tone={
                      activeStock.rsi14 != null
                        ? activeStock.rsi14 >= 70
                          ? "ochre"
                          : activeStock.rsi14 <= 30
                          ? "teal"
                          : undefined
                        : undefined
                    }
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row lg:flex-col gap-2 pt-1">
                <Link
                  href={`/stock/${encodeURIComponent(activeStock.symbol)}`}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-[4px] px-4 py-3 text-sm font-semibold transition-transform active:scale-[0.99] hover:opacity-95"
                  style={{
                    backgroundColor: "var(--accent)",
                    color: "var(--accent-contrast)",
                  }}
                >
                  Open Dossier
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
                <Link
                  href={`/compare?a=${encodeURIComponent(
                    activeStock.symbol
                  )}&b=${encodeURIComponent(comparePartner)}`}
                  className="inline-flex items-center justify-center gap-2 rounded-[4px] border px-4 py-2.5 text-xs font-semibold transition-colors hover:opacity-90"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-primary)",
                  }}
                >
                  <GitCompareArrows className="h-3.5 w-3.5" />
                  Compare vs {comparePartner}
                </Link>
              </div>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}

function SpotlightMetric({
  label,
  value,
  tone,
  borderRight,
  borderBottom,
}: {
  label: string;
  value: string;
  tone?: "teal" | "accent" | "ochre" | "crimson";
  borderRight?: boolean;
  borderBottom?: boolean;
}) {
  const color =
    tone === "teal"
      ? "var(--teal)"
      : tone === "accent"
      ? "var(--accent-text)"
      : tone === "ochre"
      ? "var(--ochre)"
      : tone === "crimson"
      ? "var(--crimson)"
      : "var(--text-primary)";

  return (
    <div
      className="px-2.5 py-2.5"
      style={{
        borderRight: borderRight ? "1px solid var(--border-subtle)" : undefined,
        borderBottom: borderBottom ? "1px solid var(--border-subtle)" : undefined,
      }}
    >
      <div
        className="text-[10px] font-mono uppercase tracking-wider"
        style={{ color: "var(--text-muted)" }}
      >
        {label}
      </div>
      <div
        className="mt-0.5 text-xs sm:text-[13px] font-mono font-semibold tabular-nums"
        style={{ color }}
      >
        {value}
      </div>
    </div>
  );
}

export function MiniConvictionRing({
  score,
  count,
  size = 40,
}: {
  score: number | null;
  count: number;
  size?: number;
}) {
  const stroke = 3.2;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = score !== null ? Math.max(0, Math.min(100, score)) : 0;
  const dashOffset = circ - (pct / 100) * circ;
  const color =
    score === null
      ? "var(--border-subtle)"
      : score >= 75
      ? "var(--teal, #0F6E56)"
      : score >= 50
      ? "var(--indigo, #1D3C5E)"
      : "var(--accent, #D14D28)";

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      title={
        score !== null
          ? `Conviction Index ${score}/100 (${count}/7 chapters stamped)`
          : "Not yet scored — open dossier to rate"
      }
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth={stroke}
          strokeDasharray={score === null ? "3 2.5" : undefined}
          opacity={score === null ? 0.7 : 0.45}
        />
        {score !== null && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
            style={{ transition: "stroke-dashoffset 320ms ease" }}
          />
        )}
      </svg>
      <span
        className="absolute font-mono font-bold tabular-nums leading-none"
        style={{
          fontSize: size >= 44 ? "11.5px" : "9.5px",
          color: score === null ? "var(--text-muted)" : "var(--text-primary)",
        }}
      >
        {score !== null ? score : "—"}
      </span>
    </div>
  );
}
