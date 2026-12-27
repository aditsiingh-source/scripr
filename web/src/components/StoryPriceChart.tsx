"use client";

import { useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, Compass, TrendingDown, TrendingUp } from "lucide-react";
import { fmtPct, fmtPrice, fmtShortDate } from "@/lib/format";
import type { TrendMoodVerdict } from "@/lib/story";
import type { StockDetail, WeeklyBar } from "@/lib/types";

type RangeKey = "3M" | "6M" | "1Y";

const RANGE_BARS: Record<RangeKey, number> = {
  "3M": 13,
  "6M": 26,
  "1Y": 52,
};

export type TrendMoodInfo = TrendMoodVerdict;

const TONE_TEXT: Record<TrendMoodInfo["tone"], string> = {
  bull: "text-[var(--signal-bull)]",
  info: "text-[var(--signal-info)]",
  warn: "text-[var(--signal-warn)]",
  bear: "text-[var(--signal-bear)]",
};

const TONE_BG: Record<TrendMoodInfo["tone"], string> = {
  bull: "bg-[var(--teal-soft)] text-[var(--signal-bull)] border-[var(--signal-bull)]/25",
  info: "bg-[var(--indigo-soft)] text-[var(--signal-info)] border-[var(--signal-info)]/25",
  warn: "bg-[var(--ochre-soft)] text-[var(--signal-warn)] border-[var(--signal-warn)]/25",
  bear: "bg-[var(--crimson-soft)] text-[var(--signal-bear)] border-[var(--signal-bear)]/25",
};

function fmtAxisMonth(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 7);
  return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
}

function fmtCompactPrice(val: number): string {
  if (val >= 10000) return `₹${(val / 1000).toFixed(1)}k`;
  if (val >= 1000) return `₹${Math.round(val).toLocaleString("en-IN")}`;
  return `₹${val.toFixed(0)}`;
}

function crossReadout(status?: string): {
  title: string;
  detail: string;
  tone: "bull" | "bear" | "info";
} {
  const lower = (status ?? "").toLowerCase();
  if (lower.includes("golden")) {
    return {
      title: "Golden Cross",
      detail: "Short-term average rests above the long-term average",
      tone: "bull",
    };
  }
  if (lower.includes("death")) {
    return {
      title: "Death Cross",
      detail: "Short-term average rests below the long-term average",
      tone: "bear",
    };
  }
  return {
    title: "Balanced Drift",
    detail: "Moving averages are moving close together",
    tone: "info",
  };
}

function rsiToneColor(rsi: number): string {
  if (rsi < 30) return "var(--signal-info)";
  if (rsi < 50) return "var(--signal-bull)";
  if (rsi <= 70) return "var(--text-primary)";
  return "var(--signal-warn)";
}

export function StoryPriceChart({
  symbol,
  companyName,
  history,
}: {
  symbol: string;
  companyName?: string;
  history: WeeklyBar[];
  weinstein: StockDetail["stage_analysis"]["weinstein"];
  trendMood?: TrendMoodInfo;
}) {
  const [range, setRange] = useState<RangeKey>("1Y");

  const validBars = useMemo(
    () => history.filter((b) => b.close !== null && b.close > 0),
    [history]
  );

  const slice = useMemo(() => {
    const count = RANGE_BARS[range];
    return validBars.slice(-count);
  }, [validBars, range]);

  const niftyData = useMemo(() => {
    const getBench = (b: (typeof slice)[number]) => b.nifty500_close ?? b.nifty_close ?? null;
    const baseBar = slice.find((b) => {
      const v = getBench(b);
      return v !== null && v > 0;
    });
    const baseNifty = baseBar ? getBench(baseBar) : null;
    if (!baseBar || !baseBar.close || !baseNifty) return [];
    const baseStock = baseBar.close;
    return slice
      .filter((b) => {
        const v = getBench(b);
        return b.close !== null && v !== null && v > 0;
      })
      .map((b) => ({
        date: b.date,
        stockRet: Number((((b.close as number) / baseStock - 1) * 100).toFixed(2)),
        niftyRet: Number((((getBench(b) as number) / baseNifty - 1) * 100).toFixed(2)),
      }));
  }, [slice]);

  const periodStats = useMemo(() => {
    if (niftyData.length < 2) return null;
    const last = niftyData[niftyData.length - 1];
    const spread = last.stockRet - last.niftyRet;
    return {
      value: spread,
      positive: spread >= 0,
    };
  }, [niftyData]);

  const yDomainNifty = useMemo(() => {
    const vals: number[] = [0];
    for (const p of niftyData) {
      vals.push(p.stockRet, p.niftyRet);
    }
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pad = (max - min) * 0.14 || 5;
    return [Math.floor(min - pad), Math.ceil(max + pad)] as const;
  }, [niftyData]);

  const tickDates = useMemo(() => {
    if (niftyData.length <= 2) return niftyData.map((d) => d.date);
    const desired = Math.min(4, niftyData.length);
    const out: string[] = [];
    const seenLabels = new Set<string>();
    for (let i = 0; i < desired; i++) {
      const idx = Math.round((i / (desired - 1)) * (niftyData.length - 1));
      const dt = niftyData[idx]?.date;
      if (!dt) continue;
      const lbl = fmtAxisMonth(dt);
      if (!seenLabels.has(lbl)) {
        seenLabels.add(lbl);
        out.push(dt);
      }
    }
    return out;
  }, [niftyData]);

  const isPriceUp = (periodStats?.value ?? 0) >= 0;
  const primaryStroke = isPriceUp ? "var(--signal-bull)" : "var(--signal-bear)";
  const gradId = `story-grad-${symbol}-nifty-${isPriceUp ? "up" : "dn"}`;

  return (
    <div className="space-y-8">
      {/* Main Open Editorial Chart Panel — vs. Nifty 500 */}
      <div className="border-b border-[var(--border-subtle)] pb-6 sm:pb-8 lg:border-b-0 lg:pb-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-display text-lg sm:text-xl font-semibold tracking-[-0.02em] text-[var(--text-secondary)]">
            {companyName ?? symbol} vs Nifty 500
          </p>

          <div className="inline-flex self-start rounded-[8px] bg-[var(--bg-surface)] p-0.5 border border-[var(--border-subtle)] shrink-0">
            {(["3M", "6M", "1Y"] as RangeKey[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-[6px] px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors cursor-pointer ${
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

        <div className="mt-6 h-[250px] sm:h-[310px] w-full pointer-events-none select-none">
          {niftyData.length >= 2 ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={niftyData} margin={{ top: 10, right: 6, left: 0, bottom: 2 }}>
                <defs>
                  <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={primaryStroke} stopOpacity={0.22} />
                    <stop offset="100%" stopColor={primaryStroke} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="3 3" />
                {niftyData.length > 0 && (() => {
                  const last = niftyData[niftyData.length - 1];
                  const closeGap = Math.abs(last.stockRet - last.niftyRet);
                  const dyStock = closeGap < 2.2 ? (last.stockRet >= last.niftyRet ? -7 : 7) : 0;
                  const dyNifty = closeGap < 2.2 ? (last.stockRet >= last.niftyRet ? 7 : -7) : 0;
                  return (
                    <>
                      <ReferenceLine
                        y={last.niftyRet}
                        stroke="var(--text-secondary)"
                        strokeOpacity={0.35}
                        strokeDasharray="2 3"
                        label={{
                          value: `${last.niftyRet > 0 ? "+" : ""}${last.niftyRet.toFixed(1)}%`,
                          position: "right",
                          dy: dyNifty,
                          fill: "var(--text-secondary)",
                          fontSize: 11,
                          fontWeight: 600,
                          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                        }}
                      />
                      <ReferenceLine
                        y={last.stockRet}
                        stroke={primaryStroke}
                        strokeOpacity={0.35}
                        strokeDasharray="2 3"
                        label={{
                          value: `${last.stockRet > 0 ? "+" : ""}${last.stockRet.toFixed(1)}%`,
                          position: "right",
                          dy: dyStock,
                          fill: isPriceUp ? "#43B36A" : "#E05252",
                          fontSize: 11,
                          fontWeight: 600,
                          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                        }}
                      />
                    </>
                  );
                })()}
                <XAxis
                  dataKey="date"
                  ticks={tickDates}
                  tickFormatter={fmtAxisMonth}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--chart-axis)", fontSize: 11 }}
                  dy={8}
                />
                <YAxis
                  domain={yDomainNifty as [number, number]}
                  orientation="right"
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${v > 0 ? "+" : ""}${v}%`}
                  tick={{ fill: "var(--chart-axis)", fontSize: 11 }}
                  width={54}
                  tickCount={4}
                />
                <Line
                  type="monotone"
                  dataKey="niftyRet"
                  stroke="var(--text-secondary)"
                  strokeWidth={1.75}
                  strokeDasharray="5 4"
                  dot={false}
                  activeDot={false}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="stockRet"
                  stroke={primaryStroke}
                  strokeWidth={2.2}
                  fill={`url(#${gradId})`}
                  dot={false}
                  activeDot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center font-reader text-sm text-[var(--text-muted)]">
              Not enough price history for this window.
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: primaryStroke }} />
            {symbol} return
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0 w-4 border-t border-dashed border-[var(--text-secondary)]" />
            <span className="text-[var(--text-secondary)]">Nifty 500 benchmark</span>
          </span>
        </div>
      </div>
    </div>
  );
}
