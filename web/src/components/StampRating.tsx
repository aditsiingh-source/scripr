"use client";

import { Check } from "lucide-react";
import { RATING_CATEGORIES } from "@/lib/ratings";
import type { RatingCategory } from "@/lib/types";

export interface StampRatingProps {
  category: RatingCategory;
  companyName: string;
  value: number | undefined;
  onChange: (val: number) => void;
  compact?: boolean;
}

export function StampRating({
  category,
  companyName,
  value,
  onChange,
  compact = false,
}: StampRatingProps) {
  const cfg = RATING_CATEGORIES.find((c) => c.key === category) ?? RATING_CATEGORIES[0];
  const isRated = typeof value === "number" && value >= 1 && value <= 5;
  const shortName = companyName.replace(/ Ltd\.?$/i, "").replace(/ Limited$/i, "");

  return (
    <section
      className={`surface-card rounded-[4px] transition-colors ${
        compact ? "p-3.5 sm:p-4 space-y-3" : "p-5 sm:p-6 space-y-5"
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: isRated ? "var(--accent)" : "var(--border-strong)" }}
              />
              Stamp · {cfg.label}
            </span>
          </div>
          {!compact ? (
            <>
              <h3 className="font-display text-lg sm:text-xl font-medium tracking-tight text-[var(--text-primary)] leading-snug">
                {cfg.question(shortName)}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">{cfg.subtitle}</p>
            </>
          ) : (
            <p className="text-xs font-medium text-[var(--text-secondary)] leading-snug">
              {cfg.question(shortName)}
            </p>
          )}
        </div>

        {/* Saved Seal Status */}
        {isRated ? (
          <span
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
            style={{
              backgroundColor: "color-mix(in srgb, var(--accent) 13%, transparent)",
              color: "var(--accent)",
              border: "1px solid color-mix(in srgb, var(--accent) 32%, transparent)",
            }}
          >
            <Check className="h-3 w-3 stroke-[2.5]" />
            <span className="font-mono tabular-nums">{value}/5</span>
            <span className="hidden sm:inline">· {cfg.scaleLabels[value - 1]}</span>
          </span>
        ) : (
          <span className="shrink-0 rounded-full border border-dashed border-[var(--border-subtle)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            Unstamped
          </span>
        )}
      </div>

      {/* 5-Stamp Editorial Seal Selector */}
      <div className="relative pt-1">
        {/* Subtle ruled connecting axis behind seals */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[10%] right-[10%] border-t border-dashed border-[var(--border-subtle)]"
          style={{ top: compact ? "22px" : "28px" }}
        />

        <div className="relative grid grid-cols-5 gap-1.5 sm:gap-2">
          {cfg.scaleLabels.map((lbl, idx) => {
            const score = idx + 1;
            const selected = isRated && value === score;
            const belowActive = isRated && score < value;

            return (
              <button
                key={score}
                type="button"
                aria-pressed={selected}
                aria-label={`${cfg.label}: ${score} out of 5 (${lbl})`}
                onClick={() => onChange(score)}
                className="group flex flex-col items-center gap-1.5 focus:outline-none cursor-pointer"
              >
                {/* Wax-seal circular stamp */}
                <span
                  className={`relative flex items-center justify-center rounded-full font-display font-semibold tabular-nums transition-all duration-200 ${
                    compact ? "h-9 w-9 text-sm" : "h-11 w-11 sm:h-12 sm:w-12 text-base"
                  } ${
                    selected
                      ? "stamp-pop scale-105 shadow-md"
                      : "group-hover:scale-105 group-active:scale-95"
                  }`}
                  style={
                    selected
                      ? {
                          backgroundColor: "var(--accent)",
                          color: "var(--accent-contrast)",
                          boxShadow:
                            "0 0 0 2px var(--bg-surface), 0 0 0 4px var(--accent), 0 6px 14px -4px color-mix(in srgb, var(--accent) 45%, transparent)",
                        }
                      : belowActive
                      ? {
                          backgroundColor: "color-mix(in srgb, var(--accent) 10%, var(--bg-elevated))",
                          color: "var(--accent)",
                          border: "1.5px solid color-mix(in srgb, var(--accent) 42%, transparent)",
                        }
                      : {
                          backgroundColor: "var(--bg-elevated)",
                          color: "var(--text-secondary)",
                          border: "1.5px solid var(--border-subtle)",
                        }
                  }
                >
                  {/* Inner pressed seal ring */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[3px] rounded-full"
                    style={{
                      border: selected
                        ? "1px dashed color-mix(in srgb, var(--accent-contrast) 45%, transparent)"
                        : belowActive
                        ? "1px solid color-mix(in srgb, var(--accent) 22%, transparent)"
                        : "1px solid transparent",
                    }}
                  />
                  {score}
                </span>

                {/* Editorial label underneath */}
                <span
                  className={`text-center leading-tight transition-colors ${
                    compact ? "text-[10px]" : "text-[10px] sm:text-[11px]"
                  } ${
                    selected
                      ? "font-semibold text-[var(--accent)]"
                      : "font-medium text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                  }`}
                >
                  {lbl}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile saved confirmation caption */}
      {isRated && (
        <p className="sm:hidden text-center font-mono text-[10px] text-[var(--text-muted)]">
          Impression saved · {cfg.scaleLabels[value - 1]}
        </p>
      )}
    </section>
  );
}
