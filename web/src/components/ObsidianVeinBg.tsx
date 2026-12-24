"use client";

export interface ObsidianPhotoVariant {
  srcDark: string;
  srcLight: string;
  objectPosition: string;
  transform: string;
}

// 15 distinct photorealistic volcanic obsidian & gold kintsugi compositions.
// Dark and pre-baked white porcelain light JPEGs swap instantaneously via CSS display
// (zero runtime filter/invert/blend-mode = zero blur, zero flash, <1ms theme switching).
export const OBSIDIAN_VARIANTS: readonly ObsidianPhotoVariant[] = [
  { srcDark: "/art/obsidian-card-1.jpg", srcLight: "/art/obsidian-card-1-light.jpg", objectPosition: "right center", transform: "scale(1.06)" },
  { srcDark: "/art/obsidian-card-2.jpg", srcLight: "/art/obsidian-card-2-light.jpg", objectPosition: "right bottom", transform: "scale(1.08)" },
  { srcDark: "/art/obsidian-side-right.jpg", srcLight: "/art/obsidian-side-right-light.jpg", objectPosition: "right center", transform: "scale(1.08)" },
  { srcDark: "/art/obsidian-side-left.jpg", srcLight: "/art/obsidian-side-left-light.jpg", objectPosition: "left center", transform: "scaleX(-1) scale(1.08)" },
  { srcDark: "/art/obsidian-card-1.jpg", srcLight: "/art/obsidian-card-1-light.jpg", objectPosition: "right top", transform: "scaleY(-1) scale(1.12)" },
  { srcDark: "/art/obsidian-card-2.jpg", srcLight: "/art/obsidian-card-2-light.jpg", objectPosition: "80% 70%", transform: "scale(1.24) rotate(-8deg)" },
  { srcDark: "/art/obsidian-side-right.jpg", srcLight: "/art/obsidian-side-right-light.jpg", objectPosition: "right top", transform: "scaleY(-1) scale(1.14)" },
  { srcDark: "/art/obsidian-card-1.jpg", srcLight: "/art/obsidian-card-1-light.jpg", objectPosition: "88% 82%", transform: "scale(1.30) rotate(6deg)" },
  { srcDark: "/art/obsidian-side-left.jpg", srcLight: "/art/obsidian-side-left-light.jpg", objectPosition: "left bottom", transform: "scale(-1, -1) scale(1.16)" },
  { srcDark: "/art/obsidian-card-2.jpg", srcLight: "/art/obsidian-card-2-light.jpg", objectPosition: "right center", transform: "scaleY(-1) scale(1.14)" },
  { srcDark: "/art/obsidian-side-right.jpg", srcLight: "/art/obsidian-side-right-light.jpg", objectPosition: "85% 60%", transform: "scale(1.26) rotate(-10deg)" },
  { srcDark: "/art/obsidian-card-1.jpg", srcLight: "/art/obsidian-card-1-light.jpg", objectPosition: "75% 40%", transform: "scale(1.22) rotate(-12deg)" },
  { srcDark: "/art/obsidian-card-2.jpg", srcLight: "/art/obsidian-card-2-light.jpg", objectPosition: "95% 90%", transform: "scale(1.34) rotate(8deg)" },
  { srcDark: "/art/obsidian-side-left.jpg", srcLight: "/art/obsidian-side-left-light.jpg", objectPosition: "20% 35%", transform: "scaleX(-1) scale(1.28) rotate(10deg)" },
  { srcDark: "/art/obsidian-side-right.jpg", srcLight: "/art/obsidian-side-right-light.jpg", objectPosition: "90% 25%", transform: "scale(1.28) rotate(12deg)" },
];

export function getObsidianVariant(symbol: string): number {
  const s = symbol.toUpperCase();
  if (s === "RELIANCE") return 11;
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
      className={`obsidian-vein-wrap pointer-events-none absolute inset-0 overflow-hidden select-none ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={v.srcDark}
        alt=""
        loading="eager"
        decoding="sync"
        className="obs-photo-dark h-full w-full object-cover"
        style={imgStyle}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={v.srcLight}
        alt=""
        loading="eager"
        decoding="sync"
        className="obs-photo-light h-full w-full object-cover"
        style={imgStyle}
      />

      {/* Soft protective reading scrim on left/bottom for razor-sharp typography */}
      <div className="obs-scrim absolute inset-0" />
    </div>
  );
}
