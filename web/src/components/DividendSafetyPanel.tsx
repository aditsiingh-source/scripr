"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fmtPct } from "@/lib/format";
import type { DividendsPayload } from "@/lib/types";

function cushionTone(payoutPct: number): { label: string; colorVar: string } {
  if (payoutPct > 100) return { label: "Stretched", colorVar: "var(--accent)" };
  if (payoutPct >= 70) return { label: "Watch", colorVar: "var(--ochre)" };
  return { label: "Comfortable", colorVar: "var(--teal)" };
}

export interface DividendSafetyPanelProps {
  dividends?: DividendsPayload;
}

export function DividendSafetyPanel({ dividends }: DividendSafetyPanelProps) {
  const [chartMode, setChartMode] = useState<"bars" | "step">("bars");

  const enriched = useMemo(() => {
    if (!dividends?.annual_dps?.length) return [];
    return dividends.annual_dps.map((row, idx, arr) => {
      const prev = idx > 0 ? arr[idx - 1].dps : null;
      const yoy = prev && prev > 0 ? ((row.dps - prev) / prev) * 100 : null;
      return {
        ...row,
        yoy,
      };
    });
  }, [dividends]);

  if (!dividends || !dividends.has_dividends || enriched.length === 0) {
    return (
      <div className="surface-card rounded-[4px] p-6 text-center space-y-1.5">
        <p className="font-display text-base font-medium text-[var(--text-primary)]">
          No Regular Dividend History
        </p>
        <p className="text-xs text-[var(--text-secondary)]">
          Capital is likely retained for reinvestment or share buybacks rather than recurring cash dividends.
        </p>
      </div>
    );
  }

  const latest = enriched[enriched.length - 1];
  const payoutRows = [...enriched].filter((r) => r.payout_pct !== null).reverse();

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="font-display text-xl font-medium tracking-tight text-[var(--text-primary)]">
            Capital Return &amp; Payout Safety
          </h3>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
            style={{
              backgroundColor: "color-mix(in srgb, var(--teal) 13%, transparent)",
              color: "var(--teal)",
              border: "1px solid color-mix(in srgb, var(--teal) 32%, transparent)",
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "var(--teal)" }} />
            {dividends.status_label}
          </span>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
          {enriched.length}-Year Ledger
        </span>
      </div>

      {/* Big Serif Stat Trio */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="surface-card rounded-[4px] p-5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Dividend Yield
          </p>
          <p
            className="mt-2 font-display text-3xl sm:text-4xl font-semibold tabular-nums leading-none"
            style={{ color: "var(--teal)" }}
          >
            {fmtPct(dividends.current_yield_pct, false, 2)}
          </p>
          <p className="mt-2 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
            Latest DPS: ₹{latest.dps.toFixed(2)} / share
          </p>
        </div>

        <div className="surface-card rounded-[4px] p-5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Payout Streak
          </p>
          <p
            className="mt-2 font-display text-3xl sm:text-4xl font-semibold tabular-nums leading-none"
            style={{ color: "var(--indigo)" }}
          >
            {dividends.streak_years}{" "}
            <span className="text-lg font-medium text-[var(--text-secondary)]">
              {dividends.streak_years === 1 ? "yr" : "yrs"}
            </span>
          </p>
          <p className="mt-2 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
            {dividends.latest_hike_pct !== null
              ? `Latest YoY: ${dividends.latest_hike_pct > 0 ? "+" : ""}${dividends.latest_hike_pct.toFixed(1)}%`
              : "Consecutive annual payouts"}
          </p>
        </div>

        <div className="surface-card rounded-[4px] p-5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
            5Y Dividend CAGR
          </p>
          <p className="mt-2 font-display text-3xl sm:text-4xl font-semibold tabular-nums leading-none text-[var(--text-primary)]">
            {dividends.cagr_5y_pct !== null
              ? `${dividends.cagr_5y_pct > 0 ? "+" : ""}${dividends.cagr_5y_pct.toFixed(1)}%`
              : "—"}
          </p>
          <p className="mt-2 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
            3Y CAGR:{" "}
            {dividends.cagr_3y_pct !== null
              ? `${dividends.cagr_3y_pct > 0 ? "+" : ""}${dividends.cagr_3y_pct.toFixed(1)}%`
              : "—"}
          </p>
        </div>
      </div>

      {/* Main Split Deck: 10Y DPS Chart + Payout Cushion Meters */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left: 10Y DPS Step / Bar Chart in Prussian Blue & Teal */}
        <div className="lg:col-span-7 surface-card rounded-[4px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-display text-base font-medium text-[var(--text-primary)]">
                Annual Dividend per Share (₹)
              </h4>
              <p className="text-xs text-[var(--text-muted)]">
                Historical payouts in Prussian blue · Latest year highlighted in teal
              </p>
            </div>
            <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setChartMode("bars")}
                className="rounded-full px-3 py-1 transition-all cursor-pointer"
                style={
                  chartMode === "bars"
                    ? { backgroundColor: "var(--indigo)", color: "var(--bg-canvas)", fontWeight: 600 }
                    : { color: "var(--text-muted)" }
                }
              >
                Bars
              </button>
              <button
                type="button"
                onClick={() => setChartMode("step")}
                className="rounded-full px-3 py-1 transition-all cursor-pointer"
                style={
                  chartMode === "step"
                    ? { backgroundColor: "var(--teal)", color: "var(--bg-canvas)", fontWeight: 600 }
                    : { color: "var(--text-muted)" }
                }
              >
                Step
              </button>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === "bars" ? (
                <BarChart data={enriched} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid, var(--border-subtle))" vertical={false} />
                  <XAxis
                    dataKey="year"
                    tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v: number) => `₹${v}`}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--bg-elevated)", fillOpacity: 0.6 }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0]?.payload as (typeof enriched)[number] | undefined;
                      if (!row) return null;
                      return (
                        <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-lg text-xs space-y-1">
                          <p className="font-mono text-[10px] text-[var(--text-muted)]">CY {row.year}</p>
                          <p className="font-display text-base font-semibold tabular-nums text-[var(--text-primary)]">
                            ₹{row.dps.toFixed(2)}
                          </p>
                          {row.yoy !== null && (
                            <p
                              className="font-mono text-[10px] tabular-nums"
                              style={{ color: row.yoy >= 0 ? "var(--teal)" : "var(--accent)" }}
                            >
                              {row.yoy > 0 ? "+" : ""}
                              {row.yoy.toFixed(1)}% YoY
                            </p>
                          )}
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="dps" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                    {enriched.map((row, idx) => (
                      <Cell
                        key={row.year}
                        fill={idx === enriched.length - 1 ? "var(--teal)" : "var(--indigo)"}
                        fillOpacity={idx === enriched.length - 1 ? 0.95 : 0.72}
                      />
                    ))}
                  </Bar>
                </BarChart>
              ) : (
                <AreaChart data={enriched} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="sutraDpsStepFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--teal)" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="var(--indigo)" stopOpacity={0.04} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid, var(--border-subtle))" vertical={false} />
                  <XAxis
                    dataKey="year"
                    tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v: number) => `₹${v}`}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0]?.payload as (typeof enriched)[number] | undefined;
                      if (!row) return null;
                      return (
                        <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-lg text-xs space-y-1">
                          <p className="font-mono text-[10px] text-[var(--text-muted)]">CY {row.year}</p>
                          <p className="font-display text-base font-semibold tabular-nums text-[var(--text-primary)]">
                            ₹{row.dps.toFixed(2)}
                          </p>
                          {row.yoy !== null && (
                            <p
                              className="font-mono text-[10px] tabular-nums"
                              style={{ color: row.yoy >= 0 ? "var(--teal)" : "var(--accent)" }}
                            >
                              {row.yoy > 0 ? "+" : ""}
                              {row.yoy.toFixed(1)}% YoY
                            </p>
                          )}
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="stepAfter"
                    dataKey="dps"
                    stroke="var(--teal)"
                    strokeWidth={2.4}
                    fill="url(#sutraDpsStepFill)"
                    dot={{ r: 3, fill: "var(--indigo)", stroke: "var(--bg-surface)", strokeWidth: 1.5 }}
                    isAnimationActive={false}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Sleek Horizontal Payout Cushion Meters */}
        <div className="lg:col-span-5 surface-card rounded-[4px] p-5 space-y-4">
          <div className="space-y-1.5">
            <h4 className="font-display text-base font-medium text-[var(--text-primary)]">
              Payout Cushion Meters
            </h4>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "var(--teal)" }} />
                Comfortable &lt;70%
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "var(--ochre)" }} />
                Watch 70–100%
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "var(--accent)" }} />
                Stretched &gt;100%
              </span>
            </div>
          </div>

          {payoutRows.length > 0 ? (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {payoutRows.map((row) => {
                const pct = row.payout_pct ?? 0;
                const info = cushionTone(pct);
                // Scale meter against 120% ceiling so 70% & 100% notches are legible
                const widthPct = Math.max(2, Math.min(100, (pct / 120) * 100));
                return (
                  <div key={row.year} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                        {row.year}
                      </span>
                      <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                        <span className="text-[var(--text-muted)] text-[10px]">
                          {info.label}
                        </span>
                        <span className="font-semibold" style={{ color: info.colorVar }}>
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <div className="relative h-2 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                      {/* Fill */}
                      <div
                        className="absolute inset-y-0 left-0 rounded-full transition-all duration-300"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: info.colorVar,
                          opacity: 0.88,
                        }}
                      />
                      {/* 70% threshold tick */}
                      <div
                        aria-hidden="true"
                        className="absolute inset-y-0 w-px bg-[var(--text-muted)]/35"
                        style={{ left: `${(70 / 120) * 100}%` }}
                      />
                      {/* 100% threshold tick */}
                      <div
                        aria-hidden="true"
                        className="absolute inset-y-0 w-px bg-[var(--text-primary)]/45"
                        style={{ left: `${(100 / 120) * 100}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex h-52 flex-col items-center justify-center rounded-[4px] border border-dashed border-[var(--border-subtle)] px-4 text-center space-y-1">
              <p className="font-display text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                {fmtPct(dividends.payout_ratio_pct)}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Trailing earnings payout ratio (multi-year EPS history unavailable)
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
