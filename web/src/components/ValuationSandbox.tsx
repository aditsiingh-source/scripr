"use client";

import { useMemo, useState } from "react";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { fmtPct, fmtPrice } from "@/lib/format";
import type { StockDetail } from "@/lib/types";

export function ValuationSandbox({
  market,
  health,
  isFinancial,
}: {
  market: StockDetail["market"];
  health: StockDetail["health"];
  isFinancial: boolean;
}) {
  const price = market.current_price ?? 0;
  const usePB = isFinancial && (market.book_value_per_share ?? 0) > 0;
  const baseEps =
    market.forward_eps && market.forward_eps > 0 ? market.forward_eps : market.trailing_eps;
  const canModelPE = !usePB && (baseEps ?? 0) > 0;
  const canModel = usePB || canModelPE;

  const defaultMultiple = usePB
    ? Number(Math.max(1.0, Math.min(5.0, market.price_to_book ?? 2.2)).toFixed(1))
    : Number(Math.max(8, Math.min(60, market.forward_pe ?? market.trailing_pe ?? 22)).toFixed(0));

  const defaultGrowth = usePB
    ? Number(
        Math.max(
          6,
          Math.min(20, (health.roe_pct ?? 14) * (1 - (market.payout_ratio_pct ?? 20) / 100))
        ).toFixed(1)
      )
    : 12;

  const [baseGrowth, setBaseGrowth] = useState(defaultGrowth);
  const [baseMultiple, setBaseMultiple] = useState(defaultMultiple);

  const isModified = baseGrowth !== defaultGrowth || baseMultiple !== defaultMultiple;

  const scenarios = useMemo(() => {
    if (!canModel || price <= 0) return [];
    const anchor = usePB ? (market.book_value_per_share ?? 0) : (baseEps ?? 0);

    const calc = (
      label: string,
      gPct: number,
      mult: number,
      accentBorder: string,
      cardBg: string,
      eyebrowColor: string
    ) => {
      const projected = anchor * Math.pow(1 + gPct / 100, 2);
      const fairValue = projected * mult;
      const upside = ((fairValue - price) / price) * 100;
      return { label, gPct, mult, projected, fairValue, upside, accentBorder, cardBg, eyebrowColor };
    };

    const gStep = usePB ? 2.5 : 5;
    const mStep = usePB ? 0.3 : Math.max(2, Math.round(baseMultiple * 0.15));

    return [
      calc(
        "Bear Case",
        Math.max(-5, baseGrowth - gStep),
        Math.max(usePB ? 0.8 : 6, baseMultiple - mStep),
        "border-t-[var(--accent,#D14D28)]",
        "bg-[var(--bg-surface)]",
        "text-[var(--accent,#D14D28)]"
      ),
      calc(
        "Base Case",
        baseGrowth,
        baseMultiple,
        "border-t-[var(--indigo,#1D3C5E)]",
        "bg-[var(--bg-elevated)]/70",
        "text-[var(--indigo,#1D3C5E)]"
      ),
      calc(
        "Bull Case",
        baseGrowth + gStep,
        baseMultiple + mStep,
        "border-t-[var(--teal,#0F6E56)]",
        "bg-[var(--bg-surface)]",
        "text-[var(--teal,#0F6E56)]"
      ),
    ];
  }, [canModel, usePB, price, market.book_value_per_share, baseEps, baseGrowth, baseMultiple]);

  const low = market.analyst_target_low;
  const mean = market.analyst_target_mean;
  const high = market.analyst_target_high;
  const hasConsensus = Boolean(low && high && mean && high > low && price > 0);
  const minBar = hasConsensus ? Math.min(low!, price) * 0.96 : 0;
  const maxBar = hasConsensus ? Math.max(high!, price) * 1.04 : 1;
  const pos = (v: number) =>
    `${Math.max(0, Math.min(100, ((v - minBar) / (maxBar - minBar)) * 100))}%`;

  return (
    <section className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent)]" />
            2-Year Forward Desk · Scenario Sandbox
          </p>
          <h3 className="mt-1 font-display text-xl font-semibold text-[var(--text-primary)]">
            {usePB
              ? "Bank Valuation Model: Exit P/B × Projected BVPS"
              : canModelPE
              ? "Earnings Model: Exit P/E × Projected EPS"
              : "Valuation Consensus Snapshot"}
          </h3>
        </div>

        {canModel && isModified && (
          <button
            type="button"
            onClick={() => {
              setBaseGrowth(defaultGrowth);
              setBaseMultiple(defaultMultiple);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        )}
      </div>

      {canModel ? (
        <>
          <div className="grid gap-5 sm:grid-cols-2 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 p-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-[var(--text-secondary)]">
                  {usePB ? "Annual BVPS Compounding" : "Annual EPS Growth (Base)"}
                </label>
                <span className="font-mono text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {baseGrowth.toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                className="sutra-slider w-full cursor-pointer"
                min={usePB ? 4 : -5}
                max={usePB ? 24 : 35}
                step={0.5}
                value={baseGrowth}
                onChange={(e) => setBaseGrowth(Number(e.target.value))}
              />
              <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
                <span>{usePB ? "4%" : "-5%"}</span>
                <span>Base Assumption</span>
                <span>{usePB ? "24%" : "35%"}</span>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-[var(--text-secondary)]">
                  {usePB ? "Exit P/B Multiple (Base)" : "Exit P/E Multiple (Base)"}
                </label>
                <span className="font-mono text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {usePB ? `${baseMultiple.toFixed(1)}x` : `${baseMultiple.toFixed(0)}x`}
                </span>
              </div>
              <input
                type="range"
                className="sutra-slider w-full cursor-pointer"
                min={usePB ? 0.8 : 6}
                max={usePB ? 6.0 : 80}
                step={usePB ? 0.1 : 1}
                value={baseMultiple}
                onChange={(e) => setBaseMultiple(Number(e.target.value))}
              />
              <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
                <span>{usePB ? "0.8x" : "6x"}</span>
                <span>Exit Multiple</span>
                <span>{usePB ? "6.0x" : "80x"}</span>
              </div>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {scenarios.map((sc) => {
              const positive = sc.upside >= 0;
              return (
                <div
                  key={sc.label}
                  className={`rounded-[4px] border border-[var(--border-subtle)] border-t-[3px] p-4 ${sc.accentBorder} ${sc.cardBg}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[10px] font-bold uppercase tracking-[0.14em] ${sc.eyebrowColor}`}
                    >
                      {sc.label}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums"
                      style={{
                        backgroundColor: positive
                          ? "color-mix(in srgb, var(--teal, #0F6E56) 14%, transparent)"
                          : "color-mix(in srgb, var(--accent, #D14D28) 14%, transparent)",
                        color: positive ? "var(--teal, #0F6E56)" : "var(--accent, #D14D28)",
                      }}
                    >
                      {fmtPct(sc.upside, true)}
                    </span>
                  </div>
                  <p className="mt-2 font-display text-3xl font-semibold tabular-nums tracking-tight text-[var(--text-primary)]">
                    {fmtPrice(sc.fairValue)}
                  </p>
                  <p className="mt-1.5 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                    {sc.gPct.toFixed(1)}%/yr →{" "}
                    {usePB ? `BVPS ${fmtPrice(sc.projected)}` : `EPS ${fmtPrice(sc.projected)}`} ×{" "}
                    {usePB ? `${sc.mult.toFixed(1)}x` : `${sc.mult.toFixed(0)}x`}
                  </p>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div
          className="rounded-[4px] border p-4 text-xs"
          style={{
            borderColor: "color-mix(in srgb, var(--ochre, #B47B1E) 35%, transparent)",
            backgroundColor: "color-mix(in srgb, var(--ochre, #B47B1E) 8%, transparent)",
            color: "var(--ochre, #B47B1E)",
          }}
        >
          Earnings per share is negative or unavailable — rely on historical revenue/book multiples
          and street targets below.
        </div>
      )}

      {hasConsensus && (
        <div className="border-t border-[var(--border-subtle)] pt-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--text-primary)]">
              Street Consensus Range{" "}
              <span className="font-mono text-[11px] font-normal text-[var(--text-muted)]">
                ({market.analyst_count ?? "N/A"} analysts)
              </span>
            </span>
            <span className="font-mono tabular-nums text-[var(--text-secondary)]">
              Low {fmtPrice(low)} · Mean{" "}
              <strong style={{ color: "var(--teal, #0F6E56)" }}>{fmtPrice(mean)}</strong> · High{" "}
              {fmtPrice(high)}
            </span>
          </div>
          <div className="relative h-2.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            <div
              className="absolute top-0 bottom-0 rounded-full"
              style={{
                left: pos(low!),
                right: `${100 - parseFloat(pos(high!))}%`,
                backgroundColor: "color-mix(in srgb, var(--indigo, #1D3C5E) 28%, transparent)",
              }}
            />
            <div
              className="absolute top-1/2 h-5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                left: pos(mean!),
                backgroundColor: "var(--teal, #0F6E56)",
              }}
            />
            <div
              className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-sm"
              style={{
                left: pos(price),
                borderColor: "var(--accent, #D14D28)",
                backgroundColor: "var(--bg-surface)",
              }}
            />
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Ring marker: Spot <strong className="font-mono text-[var(--text-primary)]">{fmtPrice(price)}</strong>{" "}
            · Teal tick: Consensus mean ({fmtPct(((mean! - price) / price) * 100, true)})
          </p>
        </div>
      )}
    </section>
  );
}
