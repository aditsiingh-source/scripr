import type { LifecycleStageName } from "./types";

export function fmtPrice(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return `₹${val.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function fmtCroreCompact(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (abs >= 100000) {
    return `${sign}₹${(abs / 100000).toFixed(2)}L Cr`;
  }
  return `${sign}₹${Math.round(abs).toLocaleString("en-IN")} Cr`;
}

export function fmtNumber(val: number | null | undefined, digits = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return val.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtPct(val: number | null | undefined, signed = false, digits = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  const prefix = signed && val > 0 ? "+" : "";
  return `${prefix}${val.toFixed(digits)}%`;
}

export function fmtMultiple(val: number | null | undefined, digits = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return `${val.toFixed(digits)}x`;
}

export function fmtYearLabel(period: string): string {
  if (!period) return "";
  const match = period.match(/^(\d{4})-(\d{2})/);
  if (!match) return period;
  const year = Number(match[1]);
  const month = Number(match[2]);
  // Indian fiscal years end in March -> FY26
  if (month === 3) {
    return `FY${String(year).slice(-2)}`;
  }
  return period.slice(0, 7);
}

export function fmtShortDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export const LIFECYCLE_STAGES: LifecycleStageName[] = [
  "Startup",
  "Hyper Growth",
  "Operating Leverage",
  "Capital Return",
  "Decline",
];

export const LIFECYCLE_BADGE: Record<
  LifecycleStageName,
  { bg: string; text: string; dot: string; ring: string; desc: string }
> = {
  Startup: {
    bg: "bg-[var(--indigo-soft)]",
    text: "text-[var(--indigo)]",
    dot: "bg-[var(--indigo)]",
    ring: "ring-[var(--indigo)]/25",
    desc: "Early-stage or currently unprofitable; watch cash runway & unit economics.",
  },
  "Hyper Growth": {
    bg: "bg-[var(--accent-soft)]",
    text: "text-[var(--accent-text)]",
    dot: "bg-[var(--accent)]",
    ring: "ring-[var(--accent)]/25",
    desc: "Rapid top-line scaling; prioritize revenue growth & margin trajectory.",
  },
  "Operating Leverage": {
    bg: "bg-[var(--teal-soft)]",
    text: "text-[var(--teal)]",
    dot: "bg-[var(--teal)]",
    ring: "ring-[var(--teal)]/25",
    desc: "Profitable compounder; revenue outpaces fixed costs, lifting margins & returns.",
  },
  "Capital Return": {
    bg: "bg-[var(--ochre-soft)]",
    text: "text-[var(--ochre)]",
    dot: "bg-[var(--ochre)]",
    ring: "ring-[var(--ochre)]/25",
    desc: "Mature cash generator; dividends, buybacks & valuation discipline matter most.",
  },
  Decline: {
    bg: "bg-[var(--crimson-soft)]",
    text: "text-[var(--crimson)]",
    dot: "bg-[var(--crimson)]",
    ring: "ring-[var(--crimson)]/25",
    desc: "Contracting sales & earnings; focus on balance-sheet safety & turnaround triggers.",
  },
};

export function weinsteinBadge(stageNumber: number | null) {
  switch (stageNumber) {
    case 2:
      return {
        bg: "bg-[var(--teal-soft)]",
        text: "text-[var(--teal)]",
        dot: "bg-[var(--teal)]",
        ring: "ring-[var(--teal)]/25",
        short: "Stage 2 · Advancing",
      };
    case 1:
      return {
        bg: "bg-[var(--ochre-soft)]",
        text: "text-[var(--ochre)]",
        dot: "bg-[var(--ochre)]",
        ring: "ring-[var(--ochre)]/25",
        short: "Stage 1 · Basing",
      };
    case 3:
      return {
        bg: "bg-[var(--accent-soft)]",
        text: "text-[var(--accent-text)]",
        dot: "bg-[var(--accent)]",
        ring: "ring-[var(--accent)]/25",
        short: "Stage 3 · Topping",
      };
    case 4:
      return {
        bg: "bg-[var(--crimson-soft)]",
        text: "text-[var(--crimson)]",
        dot: "bg-[var(--crimson)]",
        ring: "ring-[var(--crimson)]/25",
        short: "Stage 4 · Declining",
      };
    default:
      return {
        bg: "bg-[var(--bg-elevated)]",
        text: "text-[var(--text-muted)]",
        dot: "bg-[var(--text-muted)]",
        ring: "ring-[var(--border-subtle)]",
        short: "Stage N/A",
      };
  }
}
