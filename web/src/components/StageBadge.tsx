import { LIFECYCLE_BADGE, weinsteinBadge } from "@/lib/format";
import type { LifecycleStageName } from "@/lib/types";

export function LifecycleBadge({
  stage,
  size = "sm",
}: {
  stage: LifecycleStageName;
  size?: "sm" | "md";
}) {
  const style = LIFECYCLE_BADGE[stage] ?? LIFECYCLE_BADGE["Capital Return"];
  const pad = size === "md" ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-[11px]";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset whitespace-nowrap ${style.bg} ${style.text} ${style.ring} ${pad}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {stage}
    </span>
  );
}

export function WeinsteinBadge({
  stageNumber,
  label,
  size = "sm",
}: {
  stageNumber: number | null;
  label?: string;
  size?: "sm" | "md";
}) {
  const style = weinsteinBadge(stageNumber);
  const pad = size === "md" ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-[11px]";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset whitespace-nowrap ${style.bg} ${style.text} ${style.ring} ${pad}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {label ?? style.short}
    </span>
  );
}
