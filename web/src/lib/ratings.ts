import type { RatingCategory } from "./types";

export interface RatingConfig {
  key: RatingCategory;
  label: string;
  question: (company: string) => string;
  subtitle: string;
  scaleLabels: [string, string, string, string, string];
}

export const RATING_CATEGORIES: RatingConfig[] = [
  {
    key: "business",
    label: "Business",
    question: (c) => `How compelling is ${c}'s core business model?`,
    subtitle: "Weigh revenue repeatability, unit economics, and customer pull.",
    scaleLabels: ["Pass", "Soft", "Fair", "Strong", "Iconic"],
  },
  {
    key: "moat",
    label: "Moat",
    question: (c) => `How defensible is ${c}'s competitive advantage?`,
    subtitle: "Switching costs, brand equity, cost scale, network effects, or license.",
    scaleLabels: ["Fragile", "Thin", "Solid", "Deep", "Fortress"],
  },
  {
    key: "moatDirection",
    label: "Durability",
    question: (c) => `Is ${c}'s moat strengthening or slipping over time?`,
    subtitle: "Track market share, pricing power, and margin resilience versus peers.",
    scaleLabels: ["Eroding", "Slipping", "Steady", "Widening", "Compounding"],
  },
  {
    key: "growth",
    label: "Growth",
    question: (c) => `How clear is ${c}'s multi-year reinvestment runway?`,
    subtitle: "Assess top-line CAGR, TAM headroom, and incremental return on capital.",
    scaleLabels: ["Shrinking", "Muted", "Measured", "Brisk", "Breakout"],
  },
  {
    key: "management",
    label: "Leadership",
    question: (c) => `How much confidence does ${c}'s leadership earn?`,
    subtitle: "Review governance record, capital allocation, and candor in execution.",
    scaleLabels: ["Weak", "Mixed", "Capable", "Trusted", "Steward"],
  },
  {
    key: "risk",
    label: "Safety",
    question: (c) => `How resilient is ${c}'s downside risk profile?`,
    subtitle: "5 = sheltered balance sheet & low threat · 1 = severe thesis-breaking risk.",
    scaleLabels: ["Severe", "Elevated", "Balanced", "Contained", "Sheltered"],
  },
  {
    key: "valuation",
    label: "Price",
    question: (c) => `How attractive is ${c}'s entry valuation today?`,
    subtitle: "Judge current multiples against historical bands and Bear/Base/Bull cases.",
    scaleLabels: ["Stretched", "Rich", "Balanced", "Sensible", "Discount"],
  },
];

export function ratingColor(score: number): { bar: string; text: string; pill: string } {
  if (score >= 5) {
    return {
      bar: "bg-[var(--teal)]",
      text: "text-[var(--teal)]",
      pill: "bg-[var(--teal-soft)] text-[var(--teal)] ring-[var(--teal)]/30",
    };
  }
  if (score >= 4) {
    return {
      bar: "bg-[var(--indigo)]",
      text: "text-[var(--indigo)]",
      pill: "bg-[var(--indigo-soft)] text-[var(--indigo)] ring-[var(--indigo)]/30",
    };
  }
  if (score >= 3) {
    return {
      bar: "bg-[var(--ochre)]",
      text: "text-[var(--ochre)]",
      pill: "bg-[var(--ochre-soft)] text-[var(--ochre)] ring-[var(--ochre)]/30",
    };
  }
  if (score >= 2) {
    return {
      bar: "bg-[var(--accent)]",
      text: "text-[var(--accent-text)]",
      pill: "bg-[var(--accent-soft)] text-[var(--accent-text)] ring-[var(--accent)]/30",
    };
  }
  return {
    bar: "bg-[var(--crimson)]",
    text: "text-[var(--crimson)]",
    pill: "bg-[var(--crimson-soft)] text-[var(--crimson)] ring-[var(--crimson)]/30",
  };
}
