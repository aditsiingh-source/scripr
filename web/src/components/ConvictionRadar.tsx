"use client";

import { useMemo } from "react";
import { RotateCcw, ArrowUpRight } from "lucide-react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { RATING_CATEGORIES } from "@/lib/ratings";
import type { LifecycleStageName, RatingCategory, RatingsMap } from "@/lib/types";

const AXIS_LABELS: Record<RatingCategory, string> = {
  business: "Business",
  moat: "Moat",
  moatDirection: "Durability",
  growth: "Growth",
  management: "Leadership",
  risk: "Safety",
  valuation: "Price",
};

export interface ConvictionRadarProps {
  ratings: RatingsMap;
  lifecycleStage?: LifecycleStageName;
  phaseNumber?: number;
  onJumpToCategory?: (cat: RatingCategory) => void;
  onReset?: () => void;
}

export function ConvictionRadar({
  ratings,
  lifecycleStage,
  phaseNumber,
  onJumpToCategory,
  onReset,
}: ConvictionRadarProps) {
  const { radarData, ratedCount, avgScore, convictionIndex, verdict } = useMemo(() => {
    const vals = RATING_CATEGORIES.map((c) => ratings[c.key]).filter(
      (v): v is number => typeof v === "number" && v >= 1 && v <= 5
    );
    const count = vals.length;
    const avg = count > 0 ? vals.reduce((a, b) => a + b, 0) / count : null;
    const index = avg !== null ? Math.round((avg / 5) * 100) : null;

    const data = RATING_CATEGORIES.map((c) => {
      const raw = ratings[c.key];
      const hasVal = typeof raw === "number" && raw >= 1 && raw <= 5;
      return {
        key: c.key,
        axis: AXIS_LABELS[c.key],
        score: hasVal ? raw : 0,
        baseline: 3,
        label: hasVal ? c.scaleLabels[raw - 1] : "Unstamped",
        rated: hasVal,
      };
    });

    const v =
      avg === null
        ? { text: "Awaiting Stamps", tone: "muted" as const }
        : avg >= 4.2
        ? { text: "High Conviction", tone: "teal" as const }
        : avg >= 3.4
        ? { text: "Constructive", tone: "indigo" as const }
        : avg >= 2.6
        ? { text: "Balanced / Watch", tone: "ochre" as const }
        : { text: "Cautious / Pass", tone: "accent" as const };

    return { radarData: data, ratedCount: count, avgScore: avg, convictionIndex: index, verdict: v };
  }, [ratings]);

  const totalCount = RATING_CATEGORIES.length;
  const toneColor =
    verdict.tone === "teal"
      ? "var(--teal)"
      : verdict.tone === "indigo"
      ? "var(--indigo)"
      : verdict.tone === "ochre"
      ? "var(--ochre)"
      : verdict.tone === "accent"
      ? "var(--accent)"
      : "var(--text-muted)";

  return (
    <div className="surface-card rounded-[4px] p-5 sm:p-6 space-y-5">
      {/* Top Eyebrow & Reset */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Conviction Radar
          </p>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5">
            <span className="font-display text-4xl sm:text-5xl font-semibold tabular-nums tracking-tight text-[var(--text-primary)] leading-none">
              {convictionIndex !== null ? convictionIndex : "—"}
            </span>
            <span className="font-mono text-xs text-[var(--text-muted)]">/ 100</span>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: `color-mix(in srgb, ${toneColor} 14%, transparent)`,
                color: toneColor,
                border: `1px solid color-mix(in srgb, ${toneColor} 32%, transparent)`,
              }}
            >
              {verdict.text}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
            <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">
              {ratedCount} / {totalCount} stamped
            </span>
            {avgScore !== null && (
              <>
                <span className="text-[var(--text-muted)]">·</span>
                <span className="tabular-nums">Avg {avgScore.toFixed(2)} / 5</span>
              </>
            )}
            {lifecycleStage && (
              <>
                <span className="text-[var(--text-muted)]">·</span>
                <span>
                  {phaseNumber ? `Phase ${phaseNumber} · ` : ""}
                  {lifecycleStage}
                </span>
              </>
            )}
          </div>
        </div>

        {ratedCount > 0 && onReset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        )}
      </div>

      {/* Radar Visualization */}
      <div className="relative h-64 sm:h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="50%" outerRadius="74%" data={radarData}>
            <defs>
              <radialGradient id="sutraConvictionFill" cx="50%" cy="50%" r="55%">
                <stop offset="0%" stopColor="var(--indigo)" stopOpacity={0.28} />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.34} />
              </radialGradient>
            </defs>
            <PolarGrid stroke="var(--border-subtle)" gridType="polygon" />
            <PolarAngleAxis
              dataKey="axis"
              tick={{
                fill: "var(--text-secondary)",
                fontSize: 11,
                fontWeight: 500,
              }}
            />
            <PolarRadiusAxis
              angle={90}
              domain={[0, 5]}
              tickCount={6}
              tick={{ fill: "var(--text-muted)", fontSize: 9 }}
              axisLine={false}
            />
            {/* Neutral 3/5 reference silhouette */}
            <Radar
              name="Neutral (3/5)"
              dataKey="baseline"
              stroke="var(--indigo)"
              strokeOpacity={0.45}
              strokeWidth={1.2}
              strokeDasharray="4 4"
              fill="var(--indigo)"
              fillOpacity={0.04}
              isAnimationActive={false}
            />
            {/* User's stamped conviction polygon */}
            {ratedCount > 0 && (
              <Radar
                name="Conviction"
                dataKey="score"
                stroke="var(--accent)"
                strokeWidth={2.2}
                fill="url(#sutraConvictionFill)"
                fillOpacity={1}
                dot={{
                  r: 3.5,
                  fill: "var(--accent)",
                  stroke: "var(--bg-surface)",
                  strokeWidth: 1.5,
                }}
                isAnimationActive={true}
              />
            )}
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0]?.payload as (typeof radarData)[number] | undefined;
                if (!row) return null;
                return (
                  <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 shadow-lg text-xs">
                    <p className="font-semibold text-[var(--text-primary)]">{row.axis}</p>
                    <p className="mt-0.5 font-mono tabular-nums text-[var(--text-secondary)]">
                      {row.rated ? `${row.score} / 5 · ${row.label}` : "Not stamped yet"}
                    </p>
                  </div>
                );
              }}
            />
          </RadarChart>
        </ResponsiveContainer>

        {/* Graceful empty overlay when 0 stamped */}
        {ratedCount === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="rounded-[4px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur-sm px-4 py-2.5 text-center shadow-sm">
              <p className="font-display text-sm font-medium text-[var(--text-primary)]">
                Shape your thesis polygon
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                Stamp any chapter to plot your live score
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Legend line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[var(--text-muted)] border-t border-[var(--border-subtle)] pt-3">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: "var(--accent)" }}
          />
          Your Stamped Polygon
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block w-4 border-t border-dashed"
            style={{ borderColor: "var(--indigo)" }}
          />
          Neutral Baseline (3/5)
        </span>
      </div>

      {/* Clickable Chapter Axis Pill Chips */}
      <div className="flex flex-wrap gap-1.5">
        {radarData.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => onJumpToCategory?.(item.key)}
            disabled={!onJumpToCategory}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all ${
              onJumpToCategory ? "cursor-pointer hover:border-[var(--accent)]" : "cursor-default"
            }`}
            style={{
              backgroundColor: item.rated
                ? "color-mix(in srgb, var(--accent) 10%, var(--bg-elevated))"
                : "var(--bg-elevated)",
              borderColor: item.rated
                ? "color-mix(in srgb, var(--accent) 32%, transparent)"
                : "var(--border-subtle)",
              color: item.rated ? "var(--text-primary)" : "var(--text-muted)",
            }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: item.rated ? "var(--accent)" : "var(--border-strong)",
              }}
            />
            <span>{item.axis}</span>
            <span className="font-mono tabular-nums text-[10px] opacity-80">
              {item.rated ? `${item.score}/5` : "—"}
            </span>
            {onJumpToCategory && <ArrowUpRight className="h-2.5 w-2.5 opacity-55" />}
          </button>
        ))}
      </div>
    </div>
  );
}
