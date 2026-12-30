import type { StockDetail } from "@/lib/types";

interface AnnualReturnItem {
  year: number;
  pct: number;
  ytd?: boolean;
}

function fmtBarPct(pct: number, compact: boolean): string {
  const sign = pct > 0 ? "+" : "";
  if (compact || Math.abs(pct) >= 100) {
    return `${sign}${Math.round(pct)}%`;
  }
  return `${sign}${pct.toFixed(1)}%`;
}

function pickGridStep(maxAbs: number): number {
  if (maxAbs <= 15) return 5;
  if (maxAbs <= 35) return 10;
  if (maxAbs <= 75) return 25;
  if (maxAbs <= 160) return 50;
  return 100;
}

export function AnnualReturnsBar({
  companyName,
  annualReturns,
  currentPrice,
}: {
  companyName: string;
  annualReturns?: StockDetail["annual_returns"];
  currentPrice: number | null;
}) {
  if (!annualReturns || !annualReturns.years || annualReturns.years.length < 2) {
    return null;
  }

  // Sync current-year YTD bar directly with latest daily close price
  const items: AnnualReturnItem[] = annualReturns.years.slice(-10).map((item) => {
    if (
      item.ytd &&
      currentPrice !== null &&
      Number.isFinite(currentPrice) &&
      currentPrice > 0 &&
      annualReturns.prev_year_close &&
      annualReturns.prev_year_close > 0
    ) {
      const livePct = ((currentPrice / annualReturns.prev_year_close) - 1) * 100;
      return { ...item, pct: Math.round(livePct * 100) / 100 };
    }
    return item;
  });

  const maxPos = Math.max(0, ...items.map((i) => (i.pct > 0 ? i.pct : 0)));
  const maxNeg = Math.max(0, ...items.map((i) => (i.pct < 0 ? Math.abs(i.pct) : 0)));
  const hasPos = maxPos > 0;
  const hasNeg = maxNeg > 0;

  // Compute clean institutional ceiling/floor in round step multiples
  const step = pickGridStep(Math.max(maxPos, maxNeg));
  const ceilPos = hasPos ? Math.ceil((maxPos * 1.12) / step) * step : 0;
  const floorNeg = hasNeg ? Math.ceil((maxNeg * 1.15) / step) * step : 0;
  const totalSpan = Math.max(1, ceilPos + floorNeg);

  // Architectural plot height (px) with clean headroom for value labels
  const plotPx = 196;
  const posPx = hasPos
    ? hasNeg
      ? Math.max(58, Math.round((ceilPos / totalSpan) * plotPx))
      : plotPx
    : 0;
  const negPx = hasNeg ? Math.max(52, plotPx - posPx) : 0;
  const totalH = posPx + negPx;
  const zeroY = posPx;

  // Subtle horizontal reference gridlines (max 2 positive + max 1 negative)
  const posGridLines: number[] = [];
  if (hasPos) {
    for (let v = step; v <= ceilPos; v += step) {
      posGridLines.push(v);
    }
  }
  const negGridLines: number[] = [];
  if (hasNeg) {
    for (let v = step; v <= floorNeg; v += step) {
      negGridLines.push(v);
    }
  }
  // Keep grid whisper-quiet: at most 2 lines above and 1 below
  const shownPosLines =
    posGridLines.length > 2
      ? [posGridLines[Math.floor((posGridLines.length - 1) / 2)], posGridLines[posGridLines.length - 1]]
      : posGridLines;
  const shownNegLines =
    negGridLines.length > 1
      ? [negGridLines[negGridLines.length - 1]]
      : negGridLines;

  // High-signal institutional stats
  const avgPct = items.reduce((acc, it) => acc + it.pct, 0) / items.length;
  const latestItem = items[items.length - 1];
  const peakPct = Math.max(...items.map((i) => i.pct));
  const troughPct = Math.min(...items.map((i) => i.pct));

  return (
    <figure
      aria-label={`${companyName} calendar-year returns over the past ${items.length} years`}
      className="pointer-events-none select-none mt-9 sm:mt-12 border-t border-[var(--border-subtle)] pt-7 sm:pt-8"
    >
      {/* Bloomberg / FT minimalist editorial header */}
      <div className="flex items-baseline justify-between gap-4 pb-5 sm:pb-6">
        <div className="flex items-baseline gap-2.5">
          <h3 className="font-display text-[19px] sm:text-[22px] font-semibold tracking-[-0.03em] text-[var(--text-primary)] leading-none">
            Yearly Returns
          </h3>
          <span className="font-mono text-[10px] sm:text-[10.5px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            {items[0].year}–{latestItem.year}
          </span>
        </div>

        <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
          <span className="text-[11px] sm:text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--text-muted)]">
            Avg
          </span>
          <span
            className={`text-[15px] sm:text-[18px] font-bold tracking-[-0.02em] leading-none ${
              avgPct >= 0 ? "text-[var(--signal-bull)]" : "text-[var(--signal-bear)]"
            }`}
          >
            {avgPct > 0 ? "+" : ""}
            {avgPct.toFixed(1)}%
          </span>
        </div>
      </div>

      {/* Architectural canvas — zero heavy box chrome, pure Swiss grid & datum */}
      <div className="relative pt-4 pb-1">
        {/* Main plot area with whisper-quiet horizontal reference rules */}
        <div className="relative pl-8 sm:pl-11" style={{ height: `${totalH}px` }}>
          {/* Positive reference rules */}
          {shownPosLines.map((v) => {
            const topPx = zeroY - (v / ceilPos) * posPx;
            return (
              <div
                key={`p-${v}`}
                className="absolute inset-x-0 flex items-center"
                style={{ top: `${topPx}px` }}
              >
                <span className="w-7 sm:w-9 shrink-0 pr-1.5 text-right font-mono text-[9px] sm:text-[10px] tabular-nums text-[var(--text-muted)]/70 leading-none">
                  +{v}%
                </span>
                <div className="flex-1 border-t border-dashed border-[var(--border-subtle)]" />
              </div>
            );
          })}

          {/* Negative reference rules */}
          {shownNegLines.map((v) => {
            const topPx = zeroY + (v / floorNeg) * negPx;
            return (
              <div
                key={`n-${v}`}
                className="absolute inset-x-0 flex items-center"
                style={{ top: `${topPx}px` }}
              >
                <span className="w-7 sm:w-9 shrink-0 pr-1.5 text-right font-mono text-[9px] sm:text-[10px] tabular-nums text-[var(--text-muted)]/70 leading-none">
                  -{v}%
                </span>
                <div className="flex-1 border-t border-dashed border-[var(--border-subtle)]" />
              </div>
            );
          })}

          {/* Authoritative 0% datum baseline */}
          <div
            className="absolute inset-x-0 z-10 flex items-center"
            style={{ top: `${zeroY}px`, transform: "translateY(-50%)" }}
          >
            <span className="w-7 sm:w-9 shrink-0 pr-1.5 text-right font-mono text-[9px] sm:text-[10px] font-semibold tabular-nums text-[var(--text-secondary)] leading-none">
              0%
            </span>
            <div className="flex-1 h-[1.5px] bg-[var(--text-primary)]/30" />
          </div>

          {/* Crisp architectural columns */}
          <div
            className="relative z-20 grid h-full gap-1.5 sm:gap-3.5"
            style={{
              gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
            }}
          >
            {items.map((item) => {
              const isPos = item.pct >= 0;
              const isYtd = Boolean(item.ytd);
              const isExtreme = item.pct === peakPct || (item.pct === troughPct && item.pct < 0);
              const rawH = isPos
                ? ceilPos > 0
                  ? (item.pct / ceilPos) * posPx
                  : 0
                : floorNeg > 0
                  ? (Math.abs(item.pct) / floorNeg) * negPx
                  : 0;
              const barH = item.pct === 0 ? 2 : Math.max(4, Math.round(rawH));

              return (
                <div key={item.year} className="relative flex flex-col items-center min-w-0 h-full">
                  {isPos ? (
                    <div
                      className="absolute inset-x-0 flex flex-col items-center"
                      style={{ bottom: `${negPx}px` }}
                    >
                      {/* Precision value label */}
                      <span
                        className={`mb-1.5 font-mono leading-none tabular-nums tracking-[-0.03em] ${
                          isYtd || isExtreme
                            ? "text-[9.5px] sm:text-[11.5px] font-bold text-[var(--signal-bull)]"
                            : "text-[8.5px] sm:text-[10.5px] font-medium text-[var(--text-secondary)]"
                        }`}
                      >
                        <span className="sm:hidden">{fmtBarPct(item.pct, true)}</span>
                        <span className="hidden sm:inline">{fmtBarPct(item.pct, false)}</span>
                      </span>

                      {/* Architectural matte bar with crisp 2px cap */}
                      <div
                        style={{
                          height: `${barH}px`,
                          backgroundImage: isYtd
                            ? "repeating-linear-gradient(-45deg, var(--signal-bull), var(--signal-bull) 4px, color-mix(in srgb, var(--signal-bull) 62%, transparent) 4px, color-mix(in srgb, var(--signal-bull) 62%, transparent) 7px)"
                            : "linear-gradient(to bottom, var(--signal-bull), color-mix(in srgb, var(--signal-bull) 76%, transparent))",
                        }}
                        className={`w-full max-w-[32px] rounded-t-[2px] border-t-[2px] border-[var(--signal-bull)] ${
                          isYtd ? "opacity-100" : isExtreme ? "opacity-95" : "opacity-85"
                        }`}
                      />
                    </div>
                  ) : (
                    <div
                      className="absolute inset-x-0 flex flex-col items-center"
                      style={{ top: `${posPx}px` }}
                    >
                      {/* Architectural negative matte bar with crisp 2px bottom cap */}
                      <div
                        style={{
                          height: `${barH}px`,
                          backgroundImage: isYtd
                            ? "repeating-linear-gradient(-45deg, var(--signal-bear), var(--signal-bear) 4px, color-mix(in srgb, var(--signal-bear) 62%, transparent) 4px, color-mix(in srgb, var(--signal-bear) 62%, transparent) 7px)"
                            : "linear-gradient(to top, var(--signal-bear), color-mix(in srgb, var(--signal-bear) 76%, transparent))",
                        }}
                        className={`w-full max-w-[32px] rounded-b-[2px] border-b-[2px] border-[var(--signal-bear)] ${
                          isYtd ? "opacity-100" : isExtreme ? "opacity-95" : "opacity-85"
                        }`}
                      />

                      {/* Precision negative value label */}
                      <span
                        className={`mt-1.5 font-mono leading-none tabular-nums tracking-[-0.03em] ${
                          isYtd || isExtreme
                            ? "text-[9.5px] sm:text-[11.5px] font-bold text-[var(--signal-bear)]"
                            : "text-[8.5px] sm:text-[10.5px] font-medium text-[var(--text-secondary)]"
                        }`}
                      >
                        <span className="sm:hidden">{fmtBarPct(item.pct, true)}</span>
                        <span className="hidden sm:inline">{fmtBarPct(item.pct, false)}</span>
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Swiss hairline bottom axis + precision tick marks + years */}
        <div className="mt-4 pl-8 sm:pl-11">
          <div className="border-t border-[var(--border-subtle)]" />
          <div
            className="grid gap-1.5 sm:gap-3.5"
            style={{
              gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
            }}
          >
            {items.map((item) => {
              const isYtd = Boolean(item.ytd);
              return (
                <div key={item.year} className="flex flex-col items-center min-w-0">
                  {/* Tiny 4px Swiss axis tick */}
                  <span
                    className={`h-1.5 w-px ${
                      isYtd ? "bg-[var(--text-primary)]" : "bg-[var(--border-strong)]"
                    }`}
                  />
                  <span
                    className={`mt-1.5 font-mono text-[9.5px] sm:text-[11px] leading-none tabular-nums ${
                      isYtd
                        ? "font-bold text-[var(--text-primary)]"
                        : "font-medium text-[var(--text-muted)]"
                    }`}
                  >
                    <span className="sm:hidden">&apos;{String(item.year).slice(2)}</span>
                    <span className="hidden sm:inline">{item.year}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </figure>
  );
}
