export interface ObsidianPhotoVariant {
  srcDark: string;
  srcLight: string;
  objectPosition: string;
  transform: string;
}

// 30 distinct curated photorealistic obsidian & white marble compositions using ONLY
// obsidian-card-1 (the asset with the crispest minimalist golden cracks, like Reliance & HDFC).
export const OBSIDIAN_VARIANTS: readonly ObsidianPhotoVariant[] = [
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right center", transform: "scale(1.06)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 45%", transform: "scale(1.08)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 55%", transform: "scale(1.08)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 40%", transform: "scale(1.06)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 60%", transform: "scale(1.06)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right center", transform: "scaleY(-1) scale(1.06)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 45%", transform: "scaleY(-1) scale(1.08)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 55%", transform: "scaleY(-1) scale(1.08)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 40%", transform: "scaleY(-1) scale(1.06)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 60%", transform: "scaleY(-1) scale(1.06)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 48%", transform: "scale(1.10)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 52%", transform: "scale(1.10)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 48%", transform: "scaleY(-1) scale(1.10)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 52%", transform: "scaleY(-1) scale(1.10)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 42%", transform: "scale(1.12)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 58%", transform: "scale(1.12)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 42%", transform: "scaleY(-1) scale(1.12)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 58%", transform: "scaleY(-1) scale(1.12)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 46%", transform: "scale(1.14)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 54%", transform: "scale(1.14)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 46%", transform: "scaleY(-1) scale(1.14)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 54%", transform: "scaleY(-1) scale(1.14)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 38%", transform: "scale(1.10)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 62%", transform: "scale(1.10)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 38%", transform: "scaleY(-1) scale(1.10)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 62%", transform: "scaleY(-1) scale(1.10)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 44%", transform: "scale(1.16)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 56%", transform: "scale(1.16)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 44%", transform: "scaleY(-1) scale(1.16)" },
  { srcDark: "/art/obsidian-card-1.webp", srcLight: "/art/obsidian-card-1-light.webp", objectPosition: "right 56%", transform: "scaleY(-1) scale(1.16)" },
];

export function getObsidianVariant(symbol: string): number {
  const s = symbol.toUpperCase();
  if (s === "RELIANCE") return 1;
  if (s === "BHARTIARTL") return 0;
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) % 997;
  }
  return hash % OBSIDIAN_VARIANTS.length;
}

export function ObsidianVeinBg({
  variant,
  className = "",
}: {
  variant: number;
  className?: string;
}) {
  const v =
    OBSIDIAN_VARIANTS[
      ((variant % OBSIDIAN_VARIANTS.length) + OBSIDIAN_VARIANTS.length) %
        OBSIDIAN_VARIANTS.length
    ];

  const imgStyle = {
    objectPosition: v.objectPosition,
    transform: v.transform,
  };

  return (
    <div
      aria-hidden="true"
      className={`obsidian-vein-wrap pointer-events-none absolute inset-y-0 right-0 w-[62%] sm:w-[56%] overflow-hidden select-none ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={v.srcDark}
        alt=""
        loading="eager"
        fetchPriority="high"
        decoding="sync"
        draggable={false}
        className="obs-photo-dark h-full w-full object-cover"
        style={imgStyle}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={v.srcLight}
        alt=""
        loading="eager"
        fetchPriority="high"
        decoding="sync"
        draggable={false}
        className="obs-photo-light h-full w-full object-cover"
        style={imgStyle}
      />

      {/* Soft protective reading scrim on left/bottom for razor-sharp typography */}
      <div className="obs-scrim absolute inset-0" />
    </div>
  );
}
