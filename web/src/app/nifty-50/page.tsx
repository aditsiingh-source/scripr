import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  INDIA_HQ_CITIES,
  INDIA_MAP_VIEWBOX,
  INDIA_STATES,
} from "@/data/indiaStates";
import { STOCK_FOOTPRINTS } from "@/data/stockFootprints";
import { STOCK_LOGOS } from "@/lib/logos";

export const metadata = {
  title: "Nifty 50 — scripr.in",
  description: "All 50 Nifty companies plotted by headquarters state across India.",
};

interface StateCluster {
  stateCode: string;
  cx: number;
  cy: number;
  symbols: string[];
}

export default function Nifty50MapPage() {
  const byState: Record<string, { symbols: string[]; xs: number[]; ys: number[] }> = {};

  for (const [symbol, fp] of Object.entries(STOCK_FOOTPRINTS)) {
    const code = fp.hqState;
    const coords = INDIA_HQ_CITIES[fp.hqCity] ?? [130, 220];
    if (!byState[code]) {
      byState[code] = { symbols: [], xs: [], ys: [] };
    }
    byState[code].symbols.push(symbol);
    byState[code].xs.push(coords[0]);
    byState[code].ys.push(coords[1]);
  }

  const clusters: StateCluster[] = Object.entries(byState).map(
    ([stateCode, data]) => {
      const cx = data.xs.reduce((a, b) => a + b, 0) / data.xs.length;
      const cy = data.ys.reduce((a, b) => a + b, 0) / data.ys.length;
      return {
        stateCode,
        cx,
        cy,
        symbols: data.symbols.sort(),
      };
    }
  );

  const hqStateSet = new Set(clusters.map((c) => c.stateCode));

  // Smallest crisp logo size inside SVG coordinates (scales responsively with map)
  const logoSize = 9.5;
  const gap = 1.6;
  const step = logoSize + gap;

  return (
    <div className="mx-auto max-w-5xl px-3 sm:px-6 pb-24 pt-6 sm:pt-20 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="pressable inline-flex items-center gap-1.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
            Nifty 50
          </h1>
        </div>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
          50 Headquarters
        </p>
      </div>

      <div className="mx-auto w-full max-w-[720px] pt-2 select-none">
        <svg
          viewBox={`0 0 ${INDIA_MAP_VIEWBOX.width} ${INDIA_MAP_VIEWBOX.height}`}
          className="h-auto w-full"
          role="img"
          aria-label="Nifty 50 companies plotted by headquarters state on map of India"
        >
          {/* Outer border pass */}
          <g
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="1.1"
            strokeLinejoin="round"
            strokeLinecap="round"
          >
            {INDIA_STATES.map((st) => (
              <path key={`outer-${st.code}-${st.name}`} d={st.d} />
            ))}
          </g>

          {/* State polygons */}
          {INDIA_STATES.map((st) => {
            const hasHq = hqStateSet.has(st.code);
            return (
              <path
                key={`${st.code}-${st.name}`}
                d={st.d}
                className={hasHq ? "map-zone-secondary" : "map-zone-none"}
                stroke={hasHq ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.08)"}
                strokeWidth={hasHq ? 0.7 : 0.5}
                strokeLinejoin="round"
              />
            );
          })}

          {/* Logo-only HQ clusters per state */}
          {clusters.map((cluster) => {
            const n = cluster.symbols.length;
            const cols = n <= 2 ? n : Math.min(5, Math.ceil(Math.sqrt(n * 1.25)));
            const rows = Math.ceil(n / cols);
            const gridW = cols * logoSize + (cols - 1) * gap;
            const gridH = rows * logoSize + (rows - 1) * gap;
            const startX = cluster.cx - gridW / 2;
            const startY = cluster.cy - gridH / 2;

            return (
              <g key={cluster.stateCode}>
                {cluster.symbols.map((sym, idx) => {
                  const col = idx % cols;
                  const row = Math.floor(idx / cols);
                  const x = startX + col * step;
                  const y = startY + row * step;
                  const src = STOCK_LOGOS[sym];
                  if (!src) return null;

                  return (
                    <a key={sym} href={`/stock/${sym}`}>
                      <title>{sym}</title>
                      <image
                        href={src}
                        x={x}
                        y={y}
                        width={logoSize}
                        height={logoSize}
                        preserveAspectRatio="xMidYMid meet"
                      />
                    </a>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
