"use client";

import { useEffect, useMemo, useState } from "react";
import { getStockLogo } from "@/lib/logos";

export type CompanyLogoSize = "sm" | "md" | "lg" | "xl";

export interface CompanyLogoProps {
  symbol: string;
  companyName: string;
  website?: string | null;
  size?: CompanyLogoSize;
  className?: string;
}

/* Larger transparent frames — zero boxy white background, full mark visibility */
const SIZE_CLASSES: Record<
  CompanyLogoSize,
  { box: string; text: string; radius: string }
> = {
  sm: { box: "h-9 w-9", text: "text-[10px] tracking-[0.04em]", radius: "rounded-md" },
  md: { box: "h-12 w-12", text: "text-[12px] tracking-[0.04em]", radius: "rounded-lg" },
  lg: { box: "h-16 w-16", text: "text-sm tracking-[0.05em]", radius: "rounded-xl" },
  xl: { box: "h-20 w-20", text: "text-base tracking-[0.06em]", radius: "rounded-2xl" },
};

/* Only genuinely dark-ink / monochrome marks that need bone-white inversion on obsidian */
const DARK_INK_LOGOS = new Set([
  "TRENT",
  "TITAN",
  "BAJAJ-AUTO",
  "COALINDIA",
  "ITC",
  "POWERINDIA",
  "BOSCHLTD",
  "SHRIRAMFIN",
  "IOC",
  "TECHM",
  "HYUNDAI",
  "BAJAJHLDNG",
  "APOLLOHOSP",
]);

function getMonogram(symbol: string, companyName: string): string {
  const cleanSym = symbol.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (cleanSym.length >= 2) {
    return cleanSym.slice(0, 2);
  }
  const words = companyName
    .replace(/\b(Limited|Ltd\.?|India|Industries|Corporation|Corp\.?)\b/gi, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (cleanSym || companyName.slice(0, 2) || "AM").toUpperCase();
}

export function CompanyLogo({
  symbol,
  companyName,
  size = "md",
  className = "",
}: CompanyLogoProps) {
  const [failed, setFailed] = useState(false);

  const upper = symbol.toUpperCase();
  const logoSrc = useMemo(() => getStockLogo(upper), [upper]);
  const monogram = useMemo(() => getMonogram(upper, companyName), [upper, companyName]);
  const isDarkInk = DARK_INK_LOGOS.has(upper);

  useEffect(() => {
    setFailed(false);
  }, [logoSrc]);

  const spec = SIZE_CLASSES[size];
  const showImage = Boolean(logoSrc) && !failed;

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center bg-transparent select-none ${
        showImage
          ? ""
          : "border border-[var(--border-strong)] bg-[var(--bg-elevated)]"
      } ${spec.box} ${spec.radius} ${className}`}
      title={companyName}
      aria-label={`${companyName} logo`}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoSrc!}
          alt={companyName}
          loading="eager"
          decoding="async"
          onError={() => setFailed(true)}
          className={`h-full w-full object-contain ${isDarkInk ? "company-logo-dark-ink" : "company-logo-brand"}`}
        />
      ) : (
        <span className={`font-mono font-semibold text-[var(--text-primary)] ${spec.text}`}>
          {monogram}
        </span>
      )}
    </div>
  );
}
