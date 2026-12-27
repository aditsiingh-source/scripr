"use client";

import { useMemo, useState } from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import { fmtPct, fmtPrice } from "@/lib/format";
import type { StockDetail, WeeklyBar } from "@/lib/types";

type ChartMode = "price" | "alpha";
type RangeKey = "3M" | "6M" | "1Y" | "2Y" | "MAX";

function stagePalette(stageNumber: number | null) {
  switch (stageNumber) {
    case 2:
      return { colorVar: "var(--teal)", short: "Stage 2 · Advancing" };
    case 1:
      return { colorVar: "var(--ochre)", short: "Stage 1 · Basing" };
    case 3:
      return { colorVar: "var(--ochre)", short: "Stage 3 · Topping" };
    case 4:
      return { colorVar: "var(--accent)", short: "Stage 4 · Declining" };
    default:
      return { colorVar: "var(--text-muted)", short: "Stage N/A" };
  }
}

function shortDateLabel(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso.slice(2, 7);
  return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
}

/** Crisp Semi-circular SVG RSI(14) Gauge Dial */
function RsiGaugeDial({ rsi }: { rsi: number | null | undefined }) {
  const hasRsi = typeof rsi === "number" && !Number.isNaN(rsi);
  const clamped = hasRsi ? Math.max(0, Math.min(100, rsi)) : 50;

  // Map 0..100 onto angle PI (left, 180deg) .. 0 (right, 0deg)
  const cx = 100;
  const cy = 94;
  const r = 74;

  const pt = (val: number, radius = r) => {
    const theta = Math.PI * (1 - val / 100);
    return {
      x: cx + radius * Math.cos(theta),
      y: cy - radius * Math.sin(theta),
    };
  };

  const arcPath = (startVal: number, endVal: number, radius = r) => {
    const s = pt(startVal, radius);
    const e = pt(endVal, radius);
    const largeArc = endVal - startVal > 50 ? 1 : 0;
    return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
  };

  const needleTip = pt(clamped, r - 12);
  const needleBase1 = (() => {
    const theta = Math.PI * (1 - clamped / 100) + Math.PI / 2;
    return { x: cx + 4 * Math.cos(theta), y: cy - 4 * Math.sin(theta) };
  })();
  const needleBase2 = (() => {
    const theta = Math.PI * (1 - clamped / 100) - Math.PI / 2;
    return { x: cx + 4 * Math.cos(theta), y: cy - 4 * Math.sin(theta) };
  })();

  const zone = !hasRsi
    ? { label: "Unavailable", colorVar: "var(--text-muted)" }
    : clamped <= 30
    ? { label: "Oversold", colorVar: "var(--teal)" }
    : clamped >= 70
    ? { label: "Overbought", colorVar: "var(--accent)" }
    : { label: "Neutral", colorVar: "var(--indigo)" };

  return (
    <div className="flex flex-col items-center justify-center rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 px-3 py-3 sm:px-4">
      <div className="w-full max-w-[210px]">
        <svg viewBox="0 0 200 112" className="w-full h-auto overflow-visible" role="img" aria-label={`RSI 14 gauge: ${hasRsi ? rsi.toFixed(1) : "unavailable"}`}>
          {/* Subtle base arc */}
          <path
            d={arcPath(0, 100)}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth={11}
            strokeLinecap="butt"
          />
          {/* Oversold 0–30 */}
          <path
            d={arcPath(0, 29.2)}
            fill="none"
            stroke="var(--teal)"
            strokeOpacity={0.78}
            strokeWidth={11}
          />
          {/* Neutral 30–70 */}
          <path
            d={arcPath(30.8, 69.2)}
            fill="none"
            stroke="var(--indigo)"
            strokeOpacity={0.5}
            strokeWidth={11}
          />
          {/* Overbought 70–100 */}
          <path
            d={arcPath(70.8, 100)}
            fill="none"
            stroke="var(--accent)"
            strokeOpacity={0.78}
            strokeWidth={11}
          />

          {/* Scale tick labels */}
          <text x={15} y={108} fontSize={9} fill="var(--text-muted)" textAnchor="middle" className="font-mono">
            0
          </text>
          <text x={cx + (r + 13) * Math.cos(Math.PI * 0.7)} y={cy - (r + 13) * Math.sin(Math.PI * 0.7)} fontSize={9} fill="var(--text-muted)" textAnchor="middle" className="font-mono">
            30
          </text>
          <text x={cx} y={cy - r - 11} fontSize={9} fill="var(--text-muted)" textAnchor="middle" className="font-mono">
            50
          </text>
          <text x={cx + (r + 13) * Math.cos(Math.PI * 0.3)} y={cy - (r + 13) * Math.sin(Math.PI * 0.3)} fontSize={9} fill="var(--text-muted)" textAnchor="middle" className="font-mono">
            70
          </text>
          <text x={185} y={108} fontSize={9} fill="var(--text-muted)" textAnchor="middle" className="font-mono">
            100
          </text>

          {/* Tapered editorial needle */}
          {hasRsi && (
            <polygon
              points={`${needleTip.x.toFixed(2)},${needleTip.y.toFixed(2)} ${needleBase1.x.toFixed(2)},${needleBase1.y.toFixed(2)} ${needleBase2.x.toFixed(2)},${needleBase2.y.toFixed(2)}`}
              fill="var(--text-primary)"
              opacity={0.92}
            />
          )}
          <circle
            cx={cx}
            cy={cy}
            r={6.5}
            fill="var(--bg-surface)"
            stroke={zone.colorVar}
            strokeWidth={2.5}
          />
        </svg>
      </div>

      <div className="-mt-1 flex flex-col items-center text-center">
        <div className="flex items-baseline gap-1.5">
          <span className="font-display text-2xl font-semibold tabular-nums leading-none text-[var(--text-primary)]">
            {hasRsi ? rsi.toFixed(1) : "—"}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            RSI(14)
          </span>
        </div>
        <span
          className="mt-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide"
          style={{
            backgroundColor: `color-mix(in srgb, ${zone.colorVar} 14%, transparent)`,
            color: zone.colorVar,
          }}
        >
          {zone.label}
        </span>
      </div>
    </div>
  );
}

export interface PriceWaveChartProps {
  symbol: string;
  history: WeeklyBar[];
  weinstein: StockDetail["stage_analysis"]["weinstein"];
}

export function PriceWaveChart({ symbol, history, weinstein }: PriceWaveChartProps) {
  const [mode, setMode] = useState<ChartMode>("price");
  const [range, setRange] = useState<RangeKey>("1Y");
  const [showMA50, setShowMA50] = useState(true);
  const [showMA200, setShowMA200] = useState(true);
  const [showMA30w, setShowMA30w] = useState(true);
  const [showVolume, setShowVolume] = useState(false);

  const stage = stagePalette(weinstein.stage_number);

  const sliced = useMemo(() => {
    const map: Record<RangeKey, number> = {
      "3M": 13,
      "6M": 26,
      "1Y": 52,
      "2Y": 104,
      MAX: history.length,
    };
    return history.slice(-map[range]);
  }, [history, range]);

  const series = useMemo(() => {
    if (!sliced.length) return [];
    const baseStock = sliced.find((b) => b.close !== null && b.close > 0)?.close ?? 1;
    const baseNifty = sliced.find((b) => b.nifty_close !== null && (b.nifty_close ?? 0) > 0)?.nifty_close ?? 1;
    return sliced.map((b) => ({
      date: b.date,
      label: shortDateLabel(b.date),
      close: b.close,
      ma50d: b.ma50d ?? null,
      ma200d: b.ma200d ?? null,
      ma30w: b.ma30w,
      volume: b.volume,
      stockPct: b.close !== null ? Number((((b.close - baseStock) / baseStock) * 100).toFixed(2)) : null,
      niftyPct:
        b.nifty_close !== null && b.nifty_close !== undefined
          ? Number((((b.nifty_close - baseNifty) / baseNifty) * 100).toFixed(2))
          : null,
    }));
  }, [sliced]);

  const lastPoint = series[series.length - 1];
  const alphaSpread =
    lastPoint && lastPoint.stockPct !== null && lastPoint.niftyPct !== null
      ? lastPoint.stockPct - lastPoint.niftyPct
      : null;

  const slope = weinstein.ma30w_slope_4w_pct;
  const slopeColor =
    slope === null || slope === undefined
      ? "var(--text-muted)"
      : slope > 0.25
      ? "var(--teal)"
      : slope < -0.25
      ? "var(--accent)"
      : "var(--ochre)";

  const cross = weinstein.cross_status;
  const crossColor =
    cross === "Golden Cross"
      ? "var(--teal)"
      : cross === "Death Cross"
      ? "var(--accent)"
      : "var(--text-muted)";

  // 52W range progress %
  const range52Pos = useMemo(() => {
    const lo = weinstein.fifty_two_week_low;
    const hi = weinstein.fifty_two_week_high;
    const px = weinstein.price;
    if (lo === null || hi === null || px === null || hi <= lo) return null;
    return Math.max(0, Math.min(100, ((px - lo) / (hi - lo)) * 100));
  }, [weinstein]);

  return (
    <div className="surface-card rounded-[4px] p-4 sm:p-6 space-y-5">
      {/* Header Row: Title + Mode Switcher + Range Pills */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Price Wave &amp; Momentum
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h3 className="font-display text-lg sm:text-xl font-medium tracking-tight text-[var(--text-primary)]">
              {weinstein.stage}
            </h3>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: `color-mix(in srgb, ${stage.colorVar} 14%, transparent)`,
                color: stage.colorVar,
                border: `1px solid color-mix(in srgb, ${stage.colorVar} 34%, transparent)`,
              }}
            >
              {weinstein.sub_stage || stage.short}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Price & MAs vs Alpha toggle */}
          <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 text-[11px] font-medium">
            <button
              type="button"
              onClick={() => setMode("price")}
              className="rounded-full px-3 py-1 transition-all cursor-pointer whitespace-nowrap"
              style={
                mode === "price"
                  ? {
                      backgroundColor: "var(--indigo)",
                      color: "var(--bg-canvas)",
                      fontWeight: 600,
                    }
                  : { color: "var(--text-secondary)" }
              }
            >
              Price &amp; MAs
            </button>
            <button
              type="button"
              onClick={() => setMode("alpha")}
              className="rounded-full px-3 py-1 transition-all cursor-pointer whitespace-nowrap"
              style={
                mode === "alpha"
                  ? {
                      backgroundColor: "var(--indigo)",
                      color: "var(--bg-canvas)",
                      fontWeight: 600,
                    }
                  : { color: "var(--text-secondary)" }
              }
            >
              Alpha vs Nifty 50
            </button>
          </div>

          {/* Range pills */}
          <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 font-mono text-[11px]">
            {(["3M", "6M", "1Y", "2Y", "MAX"] as RangeKey[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-full px-2.5 py-1 transition-colors cursor-pointer ${
                  range === r
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-sm"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Telemetry Header: RSI Gauge Dial + Stage/Cross/Slope Deck */}
      <div className="grid gap-3 md:grid-cols-12">
        <div className="md:col-span-4 lg:col-span-3">
          <RsiGaugeDial rsi={weinstein.rsi14} />
        </div>

        <div className="md:col-span-8 lg:col-span-9 grid grid-cols-2 sm:grid-cols-4 gap-2.5 content-stretch">
          {/* Golden / Death Cross */}
          <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/45 p-3 flex flex-col justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              50 / 200 Cross
            </span>
            <div>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: `color-mix(in srgb, ${crossColor} 14%, transparent)`,
                  color: crossColor,
                }}
              >
                {cross === "Golden Cross" ? (
                  <TrendingUp className="h-3 w-3" />
                ) : cross === "Death Cross" ? (
                  <TrendingDown className="h-3 w-3" />
                ) : (
                  <Minus className="h-3 w-3" />
                )}
                {cross && cross !== "N/A" ? cross : "Neutral"}
              </span>
              {weinstein.cross_since && (
                <p className="mt-1 font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                  since {weinstein.cross_since}
                </p>
              )}
            </div>
          </div>

          {/* 30-wk MA Slope */}
          <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/45 p-3 flex flex-col justify-between gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              30-wk MA Slope
            </span>
            <div>
              <p
                className="font-display text-xl font-semibold tabular-nums leading-none"
                style={{ color: slopeColor }}
              >
                {slope !== null && slope !== undefined
                  ? `${slope > 0 ? "+" : ""}${slope.toFixed(2)}%`
                  : "—"}
              </p>
              <p className="mt-1 font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                4w rate · Price {fmtPct(weinstein.ma30w_pct_diff, true)}
              </p>
            </div>
          </div>

          {/* 6M Relative Strength vs Nifty */}
          <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/45 p-3 flex flex-col justify-between gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              6M RS vs Nifty
            </span>
            <div>
              <p
                className="font-display text-xl font-semibold tabular-nums leading-none"
                style={{
                  color:
                    (weinstein.rs_6m_vs_nifty_pct ?? 0) >= 0
                      ? "var(--teal)"
                      : "var(--accent)",
                }}
              >
                {fmtPct(weinstein.rs_6m_vs_nifty_pct, true)}
              </p>
              <p className="mt-1 font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                3M {fmtPct(weinstein.rs_3m_vs_nifty_pct, true)} · 12M{" "}
                {fmtPct(weinstein.rs_12m_vs_nifty_pct, true)}
              </p>
            </div>
          </div>

          {/* 52-Week Range Position */}
          <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/45 p-3 flex flex-col justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              52W Position
            </span>
            <div className="space-y-1.5">
              <div className="relative h-2 w-full rounded-full bg-[var(--border-subtle)]">
                {range52Pos !== null && (
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full border-2 shadow-sm"
                    style={{
                      left: `${range52Pos}%`,
                      backgroundColor: "var(--bg-surface)",
                      borderColor: stage.colorVar,
                    }}
                  />
                )}
              </div>
              <div className="flex items-center justify-between font-mono text-[9px] text-[var(--text-muted)] tabular-nums">
                <span>{fmtPrice(weinstein.fifty_two_week_low)}</span>
                <span>{fmtPrice(weinstein.fifty_two_week_high)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Indicator Toggle Chips (Price mode) OR Alpha Legend (Alpha mode) */}
      {mode === "price" ? (
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)] mr-1">
            Overlays
          </span>
          <OverlayChip active={showMA50} onClick={() => setShowMA50((v) => !v)} label="50-DMA" colorVar="var(--ochre)" />
          <OverlayChip active={showMA200} onClick={() => setShowMA200((v) => !v)} label="200-DMA" colorVar="var(--indigo)" />
          <OverlayChip active={showMA30w} onClick={() => setShowMA30w((v) => !v)} label="30-wk MA" colorVar="var(--accent)" dashed />
          <OverlayChip active={showVolume} onClick={() => setShowVolume((v) => !v)} label="Volume" colorVar="var(--text-muted)" />
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: "var(--accent)" }}>
              <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: "var(--accent)" }} />
              {symbol} {fmtPct(lastPoint?.stockPct ?? null, true)}
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: "var(--indigo)" }}>
              <span className="w-4 border-t-2 border-dashed" style={{ borderColor: "var(--indigo)" }} />
              Nifty 50 {fmtPct(lastPoint?.niftyPct ?? null, true)}
            </span>
          </div>
          {alphaSpread !== null && (
            <span
              className="rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums"
              style={{
                backgroundColor: `color-mix(in srgb, ${alphaSpread >= 0 ? "var(--teal)" : "var(--accent)"} 14%, transparent)`,
                color: alphaSpread >= 0 ? "var(--teal)" : "var(--accent)",
              }}
            >
              Alpha: {alphaSpread > 0 ? "+" : ""}
              {alphaSpread.toFixed(1)}% vs ^NSEI
            </span>
          )}
        </div>
      )}

      {/* Main Recharts ComposedChart */}
      <div className="h-72 sm:h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {mode === "price" ? (
            <ComposedChart data={series} margin={{ top: 8, right: 10, left: 2, bottom: 0 }}>
              <defs>
                <linearGradient id="sutraWaveFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--text-primary)" stopOpacity={0.1} />
                  <stop offset="100%" stopColor="var(--text-primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid, var(--border-subtle))" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                tickLine={false}
                axisLine={false}
                minTickGap={30}
              />
              <YAxis
                yAxisId="price"
                domain={["auto", "auto"]}
                tickFormatter={(v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`}
                tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                tickLine={false}
                axisLine={false}
                width={58}
              />
              {showVolume && (
                <YAxis
                  yAxisId="vol"
                  orientation="right"
                  hide
                  domain={[0, (max: number) => max * 4.5]}
                />
              )}
              <Tooltip
                cursor={{ stroke: "var(--border-strong)", strokeDasharray: "3 3" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0]?.payload as (typeof series)[number] | undefined;
                  if (!row) return null;
                  return (
                    <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-lg text-xs space-y-1.5 min-w-[168px]">
                      <p className="font-mono text-[10px] text-[var(--text-muted)]">
                        Week of {row.date}
                      </p>
                      <div className="flex items-center justify-between gap-3 font-mono tabular-nums">
                        <span className="text-[var(--text-secondary)]">Close</span>
                        <strong className="text-[var(--text-primary)]">{fmtPrice(row.close)}</strong>
                      </div>
                      {showMA30w && row.ma30w !== null && (
                        <div className="flex items-center justify-between gap-3 font-mono text-[11px] tabular-nums">
                          <span style={{ color: "var(--accent)" }}>30-wk MA</span>
                          <span className="text-[var(--text-primary)]">{fmtPrice(row.ma30w)}</span>
                        </div>
                      )}
                      {showMA50 && row.ma50d !== null && (
                        <div className="flex items-center justify-between gap-3 font-mono text-[11px] tabular-nums">
                          <span style={{ color: "var(--ochre)" }}>50-DMA</span>
                          <span className="text-[var(--text-primary)]">{fmtPrice(row.ma50d)}</span>
                        </div>
                      )}
                      {showMA200 && row.ma200d !== null && (
                        <div className="flex items-center justify-between gap-3 font-mono text-[11px] tabular-nums">
                          <span style={{ color: "var(--indigo)" }}>200-DMA</span>
                          <span className="text-[var(--text-primary)]">{fmtPrice(row.ma200d)}</span>
                        </div>
                      )}
                      {showVolume && row.volume !== null && (
                        <div className="flex items-center justify-between gap-3 font-mono text-[10px] tabular-nums border-t border-[var(--border-subtle)] pt-1">
                          <span className="text-[var(--text-muted)]">Volume</span>
                          <span className="text-[var(--text-secondary)]">
                            {(row.volume / 1e6).toFixed(2)}M
                          </span>
                        </div>
                      )}
                    </div>
                  );
                }}
              />
              {showVolume && (
                <Bar
                  yAxisId="vol"
                  dataKey="volume"
                  fill="var(--text-muted)"
                  fillOpacity={0.22}
                  radius={[2, 2, 0, 0]}
                  isAnimationActive={false}
                />
              )}
              <Area
                yAxisId="price"
                type="monotone"
                dataKey="close"
                stroke="var(--text-primary)"
                strokeWidth={2.1}
                fill="url(#sutraWaveFill)"
                dot={false}
                activeDot={{
                  r: 4,
                  fill: "var(--accent)",
                  stroke: "var(--bg-surface)",
                  strokeWidth: 2,
                }}
                isAnimationActive={false}
              />
              {showMA50 && (
                <Line
                  yAxisId="price"
                  type="monotone"
                  dataKey="ma50d"
                  stroke="var(--ochre)"
                  strokeWidth={1.5}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              )}
              {showMA200 && (
                <Line
                  yAxisId="price"
                  type="monotone"
                  dataKey="ma200d"
                  stroke="var(--indigo)"
                  strokeWidth={1.6}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              )}
              {showMA30w && (
                <Line
                  yAxisId="price"
                  type="monotone"
                  dataKey="ma30w"
                  stroke="var(--accent)"
                  strokeWidth={1.8}
                  strokeDasharray="5 3"
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              )}
            </ComposedChart>
          ) : (
            <ComposedChart data={series} margin={{ top: 8, right: 10, left: 2, bottom: 0 }}>
              <defs>
                <linearGradient id="sutraAlphaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid, var(--border-subtle))" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                tickLine={false}
                axisLine={false}
                minTickGap={30}
              />
              <YAxis
                tickFormatter={(v: number) => `${v > 0 ? "+" : ""}${v}%`}
                tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                tickLine={false}
                axisLine={false}
                width={48}
              />
              <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="3 3" />
              <Tooltip
                cursor={{ stroke: "var(--border-strong)", strokeDasharray: "3 3" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0]?.payload as (typeof series)[number] | undefined;
                  if (!row) return null;
                  const spread =
                    row.stockPct !== null && row.niftyPct !== null
                      ? row.stockPct - row.niftyPct
                      : null;
                  return (
                    <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-lg text-xs space-y-1 min-w-[164px]">
                      <p className="font-mono text-[10px] text-[var(--text-muted)]">{row.date}</p>
                      <div className="flex items-center justify-between gap-3 font-mono tabular-nums">
                        <span style={{ color: "var(--accent)" }}>{symbol}</span>
                        <strong className="text-[var(--text-primary)]">
                          {fmtPct(row.stockPct, true)}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between gap-3 font-mono tabular-nums">
                        <span style={{ color: "var(--indigo)" }}>Nifty 50</span>
                        <strong className="text-[var(--text-primary)]">
                          {fmtPct(row.niftyPct, true)}
                        </strong>
                      </div>
                      {spread !== null && (
                        <div className="flex items-center justify-between gap-3 font-mono text-[11px] tabular-nums border-t border-[var(--border-subtle)] pt-1">
                          <span className="text-[var(--text-muted)]">Alpha</span>
                          <strong
                            style={{
                              color: spread >= 0 ? "var(--teal)" : "var(--accent)",
                            }}
                          >
                            {spread > 0 ? "+" : ""}
                            {spread.toFixed(1)}%
                          </strong>
                        </div>
                      )}
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="stockPct"
                stroke="var(--accent)"
                strokeWidth={2.2}
                fill="url(#sutraAlphaFill)"
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="niftyPct"
                stroke="var(--indigo)"
                strokeWidth={1.8}
                strokeDasharray="5 3"
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
            </ComposedChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Key Levels + Reasoning Footer */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
        <LevelBox label="50-Day MA" value={fmtPrice(weinstein.ma50d)} sub={fmtPct(weinstein.ma50d_pct_diff, true)} />
        <LevelBox label="200-Day MA" value={fmtPrice(weinstein.ma200d)} sub={fmtPct(weinstein.ma200d_pct_diff, true)} />
        <LevelBox label="Resistance" value={fmtPrice(weinstein.breakout_level)} sub="Breakout pivot" />
        <LevelBox label="Support" value={fmtPrice(weinstein.support_level)} sub="Structure floor" />
      </div>

      {weinstein.reasoning.length > 0 && (
        <ul className="space-y-1 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-secondary)]">
          {weinstein.reasoning.map((line, i) => (
            <li key={i} className="flex items-start gap-2">
              <span
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: stage.colorVar }}
              />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function OverlayChip({
  active,
  onClick,
  label,
  colorVar,
  dashed = false,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  colorVar: string;
  dashed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium transition-all cursor-pointer"
      style={
        active
          ? {
              backgroundColor: `color-mix(in srgb, ${colorVar} 12%, transparent)`,
              borderColor: `color-mix(in srgb, ${colorVar} 42%, transparent)`,
              color: "var(--text-primary)",
            }
          : {
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-muted)",
            }
      }
    >
      <span
        className={`w-3 ${dashed ? "border-t-2 border-dashed" : "h-0.5 rounded-full"}`}
        style={
          dashed
            ? { borderColor: active ? colorVar : "var(--border-strong)" }
            : { backgroundColor: active ? colorVar : "var(--border-strong)" }
        }
      />
      <span>{label}</span>
    </button>
  );
}

function LevelBox({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3 py-2">
      <p className="font-mono text-[9px] uppercase tracking-wider text-[var(--text-muted)]">{label}</p>
      <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">{value}</p>
      <p className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">{sub}</p>
    </div>
  );
}
