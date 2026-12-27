"use client";

import { useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fmtPrice } from "@/lib/format";
import type { ValuationBand, ValuationBandsPayload } from "@/lib/types";

type MetricKey = "pe" | "pb" | "ps";
type RangeKey = "1Y" | "3Y" | "5Y";

type EditorialZone = "Undervalued" | "Balanced" | "Elevated" | "Stretched";

function mapZone(zone: ValuationBand["zone"]): { label: EditorialZone; colorVar: string } {
  switch (zone) {
    case "Cheap":
      return { label: "Undervalued", colorVar: "var(--teal)" };
    case "Fair":
      return { label: "Balanced", colorVar: "var(--indigo)" };
    case "Rich":
      return { label: "Elevated", colorVar: "var(--ochre)" };
    case "Expensive":
      return { label: "Stretched", colorVar: "var(--accent)" };
  }
}

function zoneFromMultiple(mult: number, b: ValuationBand): { label: EditorialZone; colorVar: string } {
  if (mult <= b.q30) return { label: "Undervalued", colorVar: "var(--teal)" };
  if (mult <= b.q70) return { label: "Balanced", colorVar: "var(--indigo)" };
  if (mult <= b.q90) return { label: "Elevated", colorVar: "var(--ochre)" };
  return { label: "Stretched", colorVar: "var(--accent)" };
}

function fmtOrdinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/** Piecewise linear estimate of exact 5Y percentile (clamped 2..98) */
function estimatePercentile(val: number, b: ValuationBand): number {
  const pts: [number, number][] = [
    [b.q10, 10],
    [b.q30, 30],
    [b.q50, 50],
    [b.q70, 70],
    [b.q90, 90],
  ];
  if (val <= b.q10) {
    const slope = (b.q30 - b.q10) / 20 || 1;
    return Math.max(2, Math.round(10 - (b.q10 - val) / slope));
  }
  if (val >= b.q90) {
    const slope = (b.q90 - b.q70) / 20 || 1;
    return Math.min(98, Math.round(90 + (val - b.q90) / slope));
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, p0] = pts[i];
    const [x1, p1] = pts[i + 1];
    if (val >= x0 && val <= x1) {
      const span = x1 - x0;
      if (span <= 0) return p0;
      return Math.round(p0 + ((val - x0) / span) * (p1 - p0));
    }
  }
  return 50;
}

/** Track coordinate (0..100%) anchoring q10 at 10%, q30 at 30%, q50 at 50%, q70 at 70%, q90 at 90% */
function trackPercent(val: number, b: ValuationBand): number {
  return Math.max(3, Math.min(97, estimatePercentile(val, b)));
}

export interface ValuationThermometerProps {
  bands?: ValuationBandsPayload;
  currentPrice: number | null;
  isFinancial: boolean;
}

export function ValuationThermometer({
  bands,
  currentPrice,
  isFinancial,
}: ValuationThermometerProps) {
  const defaultMetric: MetricKey =
    isFinancial && bands?.pb ? "pb" : bands?.pe ? "pe" : bands?.pb ? "pb" : "ps";
  const [metric, setMetric] = useState<MetricKey>(defaultMetric);
  const [range, setRange] = useState<RangeKey>("5Y");

  const activeBand = bands ? bands[metric] : null;

  const availableMetrics = useMemo(() => {
    const list: { key: MetricKey; label: string }[] = [];
    if (bands?.pe) list.push({ key: "pe", label: "P/E" });
    if (bands?.pb) list.push({ key: "pb", label: "P/B" });
    if (bands?.ps) list.push({ key: "ps", label: "P/S" });
    return list;
  }, [bands]);

  const data = useMemo(() => {
    if (!bands || !activeBand || !bands.series.length) return [];
    // Series is bi-weekly (~26 bars/year)
    const sliceMap: Record<RangeKey, number> = {
      "1Y": 27,
      "3Y": 79,
      "5Y": bands.series.length,
    };
    return bands.series.slice(-sliceMap[range]).map((p) => {
      const mult = p.close && activeBand.denominator > 0 ? p.close / activeBand.denominator : null;
      return {
        date: p.date,
        label: p.date.slice(0, 4),
        close: p.close,
        mult: mult !== null ? Number(mult.toFixed(2)) : null,
      };
    });
  }, [bands, activeBand, range]);

  if (!bands || !activeBand || data.length === 0) {
    return (
      <div className="surface-card rounded-[4px] p-6 text-center text-sm text-[var(--text-secondary)]">
        Historical valuation thermometer requires positive trailing EPS, BVPS, or revenue per share.
      </div>
    );
  }

  const zoneInfo = mapZone(activeBand.zone);
  const percentile = estimatePercentile(activeBand.current, activeBand);
  const pinPct = trackPercent(activeBand.current, activeBand);
  const vsMedianPct =
    activeBand.q50 > 0 ? ((activeBand.current - activeBand.q50) / activeBand.q50) * 100 : 0;

  const prices = data.map((d) => d.close).filter((v): v is number => typeof v === "number");
  const minVal = Math.min(...prices, activeBand.price_at_q10) * 0.93;
  const maxVal = Math.max(...prices, activeBand.price_at_q90) * 1.07;

  const ticks = [
    { key: "10th", pct: 10, val: activeBand.q10 },
    { key: "30th", pct: 30, val: activeBand.q30 },
    { key: "Median", pct: 50, val: activeBand.q50 },
    { key: "70th", pct: 70, val: activeBand.q70 },
    { key: "90th", pct: 90, val: activeBand.q90 },
  ];

  return (
    <div className="surface-card rounded-[4px] p-4 sm:p-6 space-y-6">
      {/* Top Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Multiple
          </span>
          {availableMetrics.map((m) => {
            const active = metric === m.key;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => setMetric(m.key)}
                className="rounded-full px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer"
                style={
                  active
                    ? {
                        backgroundColor: "var(--indigo)",
                        color: "var(--bg-canvas)",
                      }
                    : {
                        backgroundColor: "var(--bg-elevated)",
                        color: "var(--text-secondary)",
                        border: "1px solid var(--border-subtle)",
                      }
                }
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 text-[11px] font-mono font-medium">
          {(["1Y", "3Y", "5Y"] as RangeKey[]).map((r) => {
            const active = range === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-full px-2.5 py-1 transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm font-semibold"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {r}
              </button>
            );
          })}
        </div>
      </div>

      {/* Headline Readout */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="font-display text-3xl sm:text-4xl font-semibold tabular-nums tracking-tight text-[var(--text-primary)] leading-none">
              {activeBand.current.toFixed(1)}x
            </span>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: `color-mix(in srgb, ${zoneInfo.colorVar} 14%, transparent)`,
                color: zoneInfo.colorVar,
                border: `1px solid color-mix(in srgb, ${zoneInfo.colorVar} 34%, transparent)`,
              }}
            >
              {zoneInfo.label} · {fmtOrdinal(percentile)} pct
            </span>
          </div>
          <p className="text-xs text-[var(--text-secondary)] tabular-nums">
            {activeBand.label} · Spot {fmtPrice(currentPrice)} ·{" "}
            <span style={{ color: vsMedianPct <= 0 ? "var(--teal)" : "var(--accent)" }}>
              {vsMedianPct > 0 ? "+" : ""}
              {vsMedianPct.toFixed(1)}% vs 5Y median
            </span>
          </p>
        </div>

        <div className="text-left sm:text-right font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
          <p>Fair Corridor (30th–70th)</p>
          <p className="font-semibold text-[var(--text-primary)]">
            {activeBand.q30.toFixed(1)}x – {activeBand.q70.toFixed(1)}x
          </p>
        </div>
      </div>

      {/* Signature Horizontal Percentile Thermometer Track */}
      <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 px-4 pt-9 pb-4 sm:px-5">
        <div className="relative">
          {/* Base Ruler Track */}
          <div className="relative h-3 w-full rounded-full bg-[var(--border-subtle)]/70 overflow-hidden">
            {/* Undervalued tail (0–30%) */}
            <div
              className="absolute inset-y-0 left-0"
              style={{
                width: "30%",
                backgroundColor: "color-mix(in srgb, var(--teal) 18%, transparent)",
              }}
            />
            {/* Prussian Blue Fair-Value Corridor (30–70%) */}
            <div
              className="absolute inset-y-0"
              style={{
                left: "30%",
                width: "40%",
                backgroundColor: "color-mix(in srgb, var(--indigo) 30%, transparent)",
                borderLeft: "1px solid color-mix(in srgb, var(--indigo) 55%, transparent)",
                borderRight: "1px solid color-mix(in srgb, var(--indigo) 55%, transparent)",
              }}
            />
            {/* Elevated / Stretched tail (70–100%) */}
            <div
              className="absolute inset-y-0 right-0"
              style={{
                width: "30%",
                backgroundColor: "color-mix(in srgb, var(--ochre) 16%, transparent)",
              }}
            />
          </div>

          {/* Tick notches */}
          {ticks.map((t) => (
            <div
              key={t.key}
              className="pointer-events-none absolute top-0 -translate-x-1/2"
              style={{ left: `${t.pct}%` }}
            >
              <div
                className={`h-3 ${t.key === "Median" ? "w-0.5" : "w-px"}`}
                style={{
                  backgroundColor:
                    t.key === "Median" ? "var(--indigo)" : "var(--text-muted)",
                  opacity: t.key === "Median" ? 0.9 : 0.45,
                }}
              />
            </div>
          ))}

          {/* Exact Spot Caliper Pin */}
          <div
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 transition-all duration-300"
            style={{ left: `${pinPct}%` }}
          >
            {/* Floating label pill above pin */}
            <div
              className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 whitespace-nowrap rounded-[4px] px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums shadow-sm"
              style={{
                backgroundColor: zoneInfo.colorVar,
                color: "var(--bg-canvas)",
              }}
            >
              {activeBand.current.toFixed(1)}x
            </div>
            {/* Pin circle */}
            <div
              className="h-5 w-5 rounded-full shadow-md"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: `3px solid ${zoneInfo.colorVar}`,
              }}
            />
          </div>
        </div>

        {/* Percentile Tick Readouts */}
        <div className="relative mt-3 h-8">
          {ticks.map((t) => (
            <div
              key={t.key}
              className="absolute top-0 -translate-x-1/2 text-center leading-tight"
              style={{ left: `${t.pct}%` }}
            >
              <p
                className={`font-mono text-[10px] tabular-nums ${
                  t.key === "Median"
                    ? "font-bold text-[var(--indigo)]"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {t.val.toFixed(1)}x
              </p>
              <p className="font-mono text-[9px] uppercase tracking-wide text-[var(--text-muted)]">
                {t.key}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Price & Fair-Value Corridor Chart (Prussian Blue Zone + Crisp Ink Price Line) */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          <span className="font-mono uppercase tracking-[0.14em] text-[10px] font-semibold">
            Price vs. Historical Fair-Value Corridor
          </span>
          <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-0.5 w-3.5 rounded-full"
                style={{ backgroundColor: "var(--text-primary)" }}
              />
              Price (₹)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-3.5 rounded-[4px]"
                style={{
                  backgroundColor: "color-mix(in srgb, var(--indigo) 22%, transparent)",
                  border: "1px solid color-mix(in srgb, var(--indigo) 45%, transparent)",
                }}
              />
              30th–70th Zone
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3.5 border-t border-dashed"
                style={{ borderColor: "var(--indigo)" }}
              />
              Median
            </span>
          </div>
        </div>

        <div className="h-64 sm:h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 10, right: 12, left: 2, bottom: 0 }}>
              <defs>
                <linearGradient id="sutraPriceCorridorInk" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--text-primary)" stopOpacity={0.09} />
                  <stop offset="100%" stopColor="var(--text-primary)" stopOpacity={0} />
                </linearGradient>
              </defs>

              {/* Soft outer 10th–90th reference envelope */}
              <ReferenceArea
                y1={activeBand.price_at_q10}
                y2={activeBand.price_at_q90}
                fill="var(--indigo)"
                fillOpacity={0.04}
                ifOverflow="extendDomain"
              />
              {/* Crisp Prussian Blue 30th–70th Fair-Value Corridor */}
              <ReferenceArea
                y1={activeBand.price_at_q30}
                y2={activeBand.price_at_q70}
                fill="var(--indigo)"
                fillOpacity={0.14}
                stroke="var(--indigo)"
                strokeOpacity={0.35}
                strokeDasharray="3 3"
                ifOverflow="extendDomain"
              />

              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid, var(--border-subtle))" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(d: string) => (range === "1Y" ? d.slice(2, 7) : d.slice(0, 4))}
                ticks={data
                  .filter((p, idx) =>
                    range === "1Y"
                      ? idx % 4 === 0
                      : idx === 0 || p.date.slice(0, 4) !== data[idx - 1].date.slice(0, 4)
                  )
                  .map((p) => p.date)}
                tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                domain={[minVal, maxVal]}
                tickFormatter={(v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`}
                tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                tickLine={false}
                axisLine={false}
                width={60}
              />

              {/* Median & envelope lines */}
              <ReferenceLine
                y={activeBand.price_at_q50}
                stroke="var(--indigo)"
                strokeWidth={1.3}
                strokeDasharray="5 4"
                strokeOpacity={0.85}
              />
              <ReferenceLine
                y={activeBand.price_at_q90}
                stroke="var(--ochre)"
                strokeWidth={1}
                strokeDasharray="2 4"
                strokeOpacity={0.55}
              />
              <ReferenceLine
                y={activeBand.price_at_q10}
                stroke="var(--teal)"
                strokeWidth={1}
                strokeDasharray="2 4"
                strokeOpacity={0.55}
              />

              <Tooltip
                cursor={{ stroke: "var(--border-strong)", strokeDasharray: "3 3" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0]?.payload as (typeof data)[number] | undefined;
                  if (!row || row.close === null) return null;
                  const impliedMult = row.close / activeBand.denominator;
                  const rowZone = zoneFromMultiple(impliedMult, activeBand);
                  const rowPct = estimatePercentile(impliedMult, activeBand);
                  return (
                    <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-lg text-xs space-y-1">
                      <p className="font-mono text-[10px] text-[var(--text-muted)]">{row.date}</p>
                      <p className="font-display text-base font-semibold tabular-nums text-[var(--text-primary)]">
                        {fmtPrice(row.close)}
                      </p>
                      <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                        <span className="text-[var(--text-secondary)]">
                          {activeBand.label.replace("Trailing ", "")}:{" "}
                          <strong className="text-[var(--text-primary)]">
                            {impliedMult.toFixed(1)}x
                          </strong>
                        </span>
                        <span
                          className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: `color-mix(in srgb, ${rowZone.colorVar} 14%, transparent)`,
                            color: rowZone.colorVar,
                          }}
                        >
                          {rowZone.label} · {fmtOrdinal(rowPct)}
                        </span>
                      </div>
                    </div>
                  );
                }}
              />

              <Area
                type="monotone"
                dataKey="close"
                stroke="none"
                fill="url(#sutraPriceCorridorInk)"
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="close"
                stroke="var(--text-primary)"
                strokeWidth={2.2}
                dot={false}
                activeDot={{
                  r: 4.5,
                  fill: "var(--accent)",
                  stroke: "var(--bg-surface)",
                  strokeWidth: 2,
                }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Implied Price Anchors Strip + Note */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10px] tabular-nums">
          <span>
            <strong style={{ color: "var(--teal)" }}>10th:</strong>{" "}
            {fmtPrice(activeBand.price_at_q10)}
          </span>
          <span>
            <strong style={{ color: "var(--indigo)" }}>Median:</strong>{" "}
            {fmtPrice(activeBand.price_at_q50)}
          </span>
          <span>
            <strong style={{ color: "var(--ochre)" }}>90th:</strong>{" "}
            {fmtPrice(activeBand.price_at_q90)}
          </span>
        </div>
        <span className="text-[11px]">{bands.note}</span>
      </div>
    </div>
  );
}
