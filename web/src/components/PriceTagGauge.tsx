"use client";

import { useMemo, useState } from "react";
import {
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
import { fmtMultiple, fmtPct, fmtPrice, fmtShortDate } from "@/lib/format";
import type { PriceTagVerdict } from "@/lib/story";
import type { StockDetail, ValuationBand } from "@/lib/types";

type MetricKey = "pe" | "pb" | "ps";
type RangeKey = "1Y" | "3Y" | "5Y";

export type PriceTagVerdictInfo = PriceTagVerdict;

const VERDICT_STYLES: Record<
  PriceTagVerdictInfo["tone"],
  { pill: string; text: string; dot: string; glow: string }
> = {
  bull: {
    pill: "bg-[var(--teal-soft)] text-[var(--signal-bull)] border-[var(--signal-bull)]/30",
    text: "text-[var(--signal-bull)]",
    dot: "var(--signal-bull)",
    glow: "0 0 14px rgba(52,211,153,0.45)",
  },
  info: {
    pill: "bg-[var(--indigo-soft)] text-[var(--signal-info)] border-[var(--signal-info)]/30",
    text: "text-[var(--signal-info)]",
    dot: "var(--signal-info)",
    glow: "0 0 14px rgba(56,189,248,0.45)",
  },
  warn: {
    pill: "bg-[var(--ochre-soft)] text-[var(--signal-warn)] border-[var(--signal-warn)]/30",
    text: "text-[var(--signal-warn)]",
    dot: "var(--signal-warn)",
    glow: "0 0 14px rgba(251,191,36,0.45)",
  },
  bear: {
    pill: "bg-[var(--crimson-soft)] text-[var(--signal-bear)] border-[var(--signal-bear)]/30",
    text: "text-[var(--signal-bear)]",
    dot: "var(--signal-bear)",
    glow: "0 0 14px rgba(251,113,133,0.45)",
  },
};

const METRIC_LABELS: Record<MetricKey, { short: string; full: string }> = {
  pe: { short: "P/E", full: "Price to Earnings" },
  pb: { short: "P/B", full: "Price to Book" },
  ps: { short: "P/S", full: "Price to Sales" },
};

function ordinal(n: number): string {
  const rounded = Math.round(n);
  const mod100 = rounded % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rounded}th`;
  switch (rounded % 10) {
    case 1:
      return `${rounded}st`;
    case 2:
      return `${rounded}nd`;
    case 3:
      return `${rounded}rd`;
    default:
      return `${rounded}th`;
  }
}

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

function verdictFromZone(zone: ValuationBand["zone"]): {
  label: PriceTagVerdictInfo["label"];
  tone: PriceTagVerdictInfo["tone"];
} {
  switch (zone) {
    case "Cheap":
      return { label: "On Sale", tone: "bull" };
    case "Fair":
      return { label: "Fairly Priced", tone: "info" };
    case "Rich":
      return { label: "Getting Rich", tone: "warn" };
    case "Expensive":
      return { label: "Priced for Perfection", tone: "bear" };
  }
}

function fmtCompactPrice(val: number): string {
  if (val >= 10000) return `₹${(val / 1000).toFixed(1)}k`;
  if (val >= 1000) return `₹${Math.round(val).toLocaleString("en-IN")}`;
  return `₹${val.toFixed(0)}`;
}

// Keep consensus tone purely descriptive and SEBI-safe.
function formatStreetSummary(rec: string | null): string | null {
  if (!rec) return null;
  const key = rec.toLowerCase();
  if (key.includes("strong_buy")) return "Mostly positive";
  if (key.includes("buy") || key.includes("outperform")) return "Leaning positive";
  if (key.includes("hold") || key.includes("neutral")) return "Mixed / neutral";
  if (key.includes("underperform") || key.includes("sell")) return "Cautious tone";
  return null;
}

export function PriceTagGauge({
  stock,
  verdict,
  qualitySlot,
}: {
  stock: StockDetail;
  verdict: PriceTagVerdictInfo;
  qualitySlot?: React.ReactNode;
}) {
  const bands = stock.valuation_bands;
  const isFinancial = stock.meta.is_financial;
  const defaultMetric: MetricKey =
    isFinancial && bands?.pb ? "pb" : bands?.pe ? "pe" : bands?.pb ? "pb" : "ps";

  const [metric, setMetric] = useState<MetricKey>(defaultMetric);
  const [range, setRange] = useState<RangeKey>("5Y");

  const availableMetrics = useMemo(() => {
    const out: MetricKey[] = [];
    if (bands?.pe) out.push("pe");
    if (bands?.pb) out.push("pb");
    if (bands?.ps) out.push("ps");
    return out;
  }, [bands]);

  const activeBand = bands ? bands[metric] : null;
  const activeVerdict = useMemo(() => {
    if (!activeBand) return verdict;
    const mapped = verdictFromZone(activeBand.zone);
    return {
      ...mapped,
      multipleText: fmtMultiple(activeBand.current),
      medianText: fmtMultiple(activeBand.q50),
      percentile: estimatePercentile(activeBand.current, activeBand),
      band: activeBand,
      metricName: METRIC_LABELS[metric].short,
    };
  }, [activeBand, metric, verdict]);

  const pct = activeVerdict.percentile ?? 50;
  const trackPos = Math.max(4, Math.min(96, pct));
  const style = VERDICT_STYLES[activeVerdict.tone];

  const chartData = useMemo(() => {
    if (!bands?.series?.length || !activeBand) return [];
    const valid = bands.series.filter((pt) => pt.close !== null && pt.close > 0);
    if (!valid.length) return [];

    const years = range === "1Y" ? 1 : range === "3Y" ? 3 : 5;
    const lastDate = new Date(`${valid[valid.length - 1].date}T00:00:00`);
    const cutoff = new Date(lastDate);
    cutoff.setFullYear(cutoff.getFullYear() - years);
    const cutoffIso = cutoff.toISOString().slice(0, 10);

    const sliced = valid.filter((pt) => pt.date >= cutoffIso);
    const points = sliced.length >= 4 ? sliced : valid;

    return points.map((pt) => ({
      date: pt.date,
      year: pt.date.slice(0, 4),
      close: pt.close as number,
    }));
  }, [bands, activeBand, range]);

  const { yearTicks, yearLabelMap } = useMemo(() => {
    const seen = new Set<string>();
    const ticks: string[] = [];
    const labels: Record<string, string> = {};
    for (const pt of chartData) {
      if (!seen.has(pt.year)) {
        seen.add(pt.year);
        ticks.push(pt.date);
        labels[pt.date] = pt.year;
      }
    }
    return { yearTicks: ticks, yearLabelMap: labels };
  }, [chartData]);

  const yDomain = useMemo(() => {
    if (!chartData.length || !activeBand) return ["auto", "auto"] as const;
    const vals: number[] = [
      activeBand.price_at_q30,
      activeBand.price_at_q70,
      activeBand.price_at_q50,
    ];
    for (const pt of chartData) vals.push(pt.close);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pad = (max - min) * 0.1 || max * 0.08;
    return [Math.max(0, min - pad), max + pad] as const;
  }, [chartData, activeBand]);

  const m = stock.market;

  if (!activeBand) {
    return (
      <div className="border-t border-b border-[var(--border-subtle)] py-6 sm:py-8">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-display text-4xl font-semibold tracking-[-0.04em] text-[var(--text-primary)] tabular-nums">
            {activeVerdict.multipleText}
          </span>
        </div>
        <p className="mt-2 font-reader text-[15px] text-[var(--text-secondary)]">
          Historical valuation bands are still building for {stock.meta.symbol}.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="border-t border-b border-[var(--border-subtle)] py-6 sm:py-8">
        {/* Top Row: Tight Display Multiple + Metric Switcher inline on mobile */}
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--text-muted)]">
            {METRIC_LABELS[metric].full}
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-3">
            <span className="font-display text-5xl sm:text-6xl font-semibold leading-none tracking-[-0.05em] text-[var(--text-primary)] tabular-nums">
              {activeVerdict.multipleText}
            </span>

            {availableMetrics.length > 1 && (
              <div className="inline-flex shrink-0 rounded-[8px] bg-[var(--bg-surface)] p-0.5 border border-[var(--border-subtle)]">
                {availableMetrics.map((mk) => (
                  <button
                    key={mk}
                    type="button"
                    onClick={() => setMetric(mk)}
                    className={`rounded-[6px] px-2.5 sm:px-3 py-1.5 font-display text-xs font-semibold tracking-[-0.01em] transition-colors cursor-pointer ${
                      metric === mk
                        ? "bg-[var(--lavender)] text-[var(--lavender-ink)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {METRIC_LABELS[mk].short}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 5Y Percentile Track */}
        <div className="mt-7 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-4 py-4 sm:px-5">
          <div className="relative h-2.5 rounded-full">
            <div
              className="h-full w-full rounded-full"
              style={{
                background:
                  "linear-gradient(90deg, #43B36A 0%, #D9AD45 50%, #E05252 100%)",
              }}
            />
            <div
              className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-500"
              style={{ left: `${trackPos}%` }}
            >
              <span className="block h-5 w-5 rounded-full bg-[var(--text-primary)]" />
            </div>
          </div>

          <div className="mt-3 grid grid-cols-5 text-[10px] sm:text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
            <div className="text-left">
              <div className="text-[var(--text-secondary)] font-medium">{fmtMultiple(activeBand.q10)}</div>
              <div>10th</div>
            </div>
            <div className="text-center">
              <div className="text-[var(--text-secondary)] font-medium">{fmtMultiple(activeBand.q30)}</div>
              <div>30th</div>
            </div>
            <div className="text-center">
              <div className="text-[var(--text-primary)] font-semibold">{fmtMultiple(activeBand.q50)}</div>
              <div>Median</div>
            </div>
            <div className="text-center">
              <div className="text-[var(--text-secondary)] font-medium">{fmtMultiple(activeBand.q70)}</div>
              <div>70th</div>
            </div>
            <div className="text-right">
              <div className="text-[var(--text-secondary)] font-medium">{fmtMultiple(activeBand.q90)}</div>
              <div>90th</div>
            </div>
          </div>
        </div>

        {/* Optional Core Quality Strip (ROE · Net Margin · Debt/Equity or ROA) between track & corridor */}
        {qualitySlot && <div className="mt-6">{qualitySlot}</div>}

        {/* Fair-Value Corridor Chart */}
        {chartData.length >= 2 && (
          <div className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Historical Valuation Corridor
                </p>
                <p className="font-reader text-[14px] text-[var(--text-secondary)]">
                  Shaded band marks the 30th–70th percentile zone.
                </p>
              </div>
              <div className="inline-flex rounded-[8px] bg-[var(--bg-surface)] p-0.5 border border-[var(--border-subtle)]">
                {(["1Y", "3Y", "5Y"] as RangeKey[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRange(r)}
                    className={`rounded-[6px] px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                      range === r
                        ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-[235px] sm:h-[275px] w-full pointer-events-none select-none">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 10, right: 6, left: 0, bottom: 2 }}>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="date"
                    ticks={yearTicks}
                    tickFormatter={(v: string) => yearLabelMap[v] ?? v.slice(0, 4)}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--chart-axis)", fontSize: 11 }}
                    dy={8}
                  />
                  <YAxis
                    domain={yDomain as [number, number]}
                    orientation="right"
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={fmtCompactPrice}
                    tick={{ fill: "var(--chart-axis)", fontSize: 11 }}
                    width={58}
                    tickCount={4}
                  />
                  <ReferenceArea
                    y1={activeBand.price_at_q30}
                    y2={activeBand.price_at_q70}
                    fill="var(--signal-info)"
                    fillOpacity={0.12}
                    stroke="var(--signal-info)"
                    strokeOpacity={0.28}
                    strokeDasharray="3 3"
                    ifOverflow="extendDomain"
                  />
                  <ReferenceLine
                    y={activeBand.price_at_q50}
                    stroke="var(--signal-info)"
                    strokeDasharray="4 4"
                    strokeOpacity={0.8}
                  />
                  {m.current_price !== null && (
                    <ReferenceLine
                      y={m.current_price}
                      stroke="var(--text-primary)"
                      strokeOpacity={0.35}
                      strokeDasharray="2 3"
                      label={{
                        value: fmtCompactPrice(m.current_price),
                        position: "right",
                        fill: "var(--text-primary)",
                        fontSize: 11,
                        fontWeight: 600,
                        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                      }}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="close"
                    stroke="var(--text-primary)"
                    strokeWidth={2}
                    dot={false}
                    activeDot={false}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
