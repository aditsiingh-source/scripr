import {
  INDIA_HQ_CITIES,
  INDIA_MAP_VIEWBOX,
  INDIA_STATES,
} from "@/data/indiaStates";
import type { StockFootprint } from "@/data/stockFootprints";

type Zone = "hq" | "primary" | "secondary" | "none";

export function IndiaFootprintMap({
  footprint,
  companyName,
}: {
  footprint: StockFootprint | null;
  companyName: string;
}) {
  if (!footprint) return null;

  const primarySet = new Set(footprint.primary);
  const secondarySet = new Set(footprint.secondary);
  const hqCoords = INDIA_HQ_CITIES[footprint.hqCity] ?? [130, 220];

  const getZone = (code: string): Zone => {
    if (code === footprint.hqState) return "hq";
    if (primarySet.has(code)) return "primary";
    if (secondarySet.has(code)) return "secondary";
    return "none";
  };

  const getZoneClass = (zone: Zone): string => {
    switch (zone) {
      case "hq":
      case "primary":
        return "map-zone-primary";
      case "secondary":
        return "map-zone-secondary";
      default:
        return "map-zone-none";
    }
  };

  const getStroke = (zone: Zone): string => {
    switch (zone) {
      case "hq":
      case "primary":
        return "rgba(9,9,10,0.65)";
      case "secondary":
        return "rgba(255,255,255,0.22)";
      default:
        return "rgba(255,255,255,0.08)";
    }
  };

  const getStrokeWidth = (zone: Zone): number =>
    zone === "hq" || zone === "primary" ? 0.8 : 0.55;

  return (
    <div className="flex flex-col items-start gap-4 py-2">
      {/* 1. Title */}
      <h3 className="font-display text-[17px] sm:text-[19px] font-medium tracking-[-0.02em] text-[var(--text-primary)]">
        Where {companyName} operates the most?
      </h3>

      {/* 2. Legend row: Main Hub · Smaller Hub · Minimal · HQ */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="map-swatch-primary h-2.5 w-2.5 rounded-[3px]" />
          Main Hub
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="map-swatch-secondary h-2.5 w-2.5 rounded-[3px]" />
          Smaller Hub
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="map-swatch-none h-2.5 w-2.5 rounded-[3px]" />
          Minimal
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg className="h-3.5 w-3.5 shrink-0 text-[#cf5555]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z" />
          </svg>
          HQ · {footprint.hqCity}
        </span>
      </div>

      {/* 3. Large bare official India map (zero background box, non-interactive) */}
      <div className="w-full max-w-[390px] sm:max-w-[460px] mx-auto pt-1 select-none pointer-events-none">
        <svg
          viewBox={`0 0 ${INDIA_MAP_VIEWBOX.width} ${INDIA_MAP_VIEWBOX.height}`}
          className="h-auto w-full"
          role="img"
          aria-label={`Where ${companyName} operates across India`}
        >
          {/* Outer international border silhouette pass (covered inside by filled state polygons) */}
          <g fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round">
            {INDIA_STATES.map((st) => (
              <path key={`outer-${st.code}-${st.name}`} d={st.d} />
            ))}
          </g>

          {INDIA_STATES.map((st) => {
            const zone = getZone(st.code);
            return (
              <path
                key={`${st.code}-${st.name}`}
                d={st.d}
                className={getZoneClass(zone)}
                stroke={getStroke(zone)}
                strokeWidth={getStrokeWidth(zone)}
                strokeLinejoin="round"
              />
            );
          })}

          {/* Static Google Maps–style teardrop HQ pin anchored right at hqCoords */}
          <g transform={`translate(${hqCoords[0]}, ${hqCoords[1]})`}>
            {/* Subtle ground contact shadow */}
            <ellipse cx="0" cy="0.5" rx="4.5" ry="1.8" fill="rgba(0,0,0,0.32)" />
            {/* Teardrop pin (tip lands precisely at 0,0) */}
            <path
              d="M 0 0 C -2 -4.5 -8.5 -10.5 -8.5 -16 A 8.5 8.5 0 1 1 8.5 -16 C 8.5 -10.5 2 -4.5 0 0 Z"
              fill="#cf5555"
              stroke="rgba(0,0,0,0.38)"
              strokeWidth="0.9"
            />
            {/* Crisp inner pinhole */}
            <circle cx="0" cy="-16" r="3" fill="var(--bg-canvas)" />
          </g>
        </svg>
      </div>
    </div>
  );
}
