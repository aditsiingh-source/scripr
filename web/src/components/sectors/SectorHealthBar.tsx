"use client";

export function SectorHealthBar({
  stage1,
  stage2,
  stage3,
  stage4,
  size = "md",
}: {
  stage1: number;
  stage2: number;
  stage3: number;
  stage4: number;
  size?: "md" | "lg";
}) {
  const rising = stage2;
  const flat = stage1 + stage3;
  const falling = stage4;
  const total = Math.max(1, rising + flat + falling);

  const risingPct = Math.round((rising / total) * 100);
  const fallingPct = Math.round((falling / total) * 100);
  const flatPct = Math.max(0, 100 - risingPct - fallingPct);

  const heightCls = size === "lg" ? "h-11 rounded-[10px]" : "h-8 rounded-[8px]";
  const textCls =
    size === "lg"
      ? "text-[12.5px] sm:text-[13.5px]"
      : "text-[11px] sm:text-[11.5px]";

  const segments = [
    {
      key: "rising",
      label: "Rising",
      pct: risingPct,
      count: rising,
      bg: "color-mix(in srgb, var(--signal-bull) 19%, transparent)",
      ink: "var(--signal-bull)",
    },
    {
      key: "flat",
      label: "Flat",
      pct: flatPct,
      count: flat,
      bg: "var(--bg-elevated)",
      ink: "var(--text-muted)",
    },
    {
      key: "falling",
      label: "Falling",
      pct: fallingPct,
      count: falling,
      bg: "color-mix(in srgb, var(--signal-bear) 19%, transparent)",
      ink: "var(--signal-bear)",
    },
  ].filter((s) => s.pct > 0);

  return (
    <div
      className={`flex w-full overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-canvas)] ${heightCls}`}
      role="img"
      aria-label={`${risingPct}% Rising, ${flatPct}% Flat, ${fallingPct}% Falling`}
    >
      {segments.map((seg, i) => {
        const showFull = seg.pct >= 25;
        const showShort = !showFull && seg.pct >= 12;
        return (
          <div
            key={seg.key}
            style={{
              width: `${seg.pct}%`,
              backgroundColor: seg.bg,
              color: seg.ink,
              borderLeft: i > 0 ? "1.5px solid var(--bg-surface)" : "none",
            }}
            title={`${seg.pct}% ${seg.label} (${seg.count} stocks)`}
            className={`flex items-center justify-center overflow-hidden px-1.5 font-sans font-semibold tracking-[-0.01em] tabular-nums whitespace-nowrap transition-[width] duration-300 ${textCls}`}
          >
            {showFull
              ? `${seg.pct}% ${seg.label}`
              : showShort
                ? `${seg.pct}%`
                : ""}
          </div>
        );
      })}
    </div>
  );
}
