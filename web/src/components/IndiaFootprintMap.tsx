import {
  INDIA_HQ_CITIES,
  INDIA_MAP_VIEWBOX,
  INDIA_STATES,
} from "@/data/indiaStates";
import { STOCK_FOOTPRINTS } from "@/data/stockFootprints";

type Zone = "hq" | "primary" | "secondary" | "none";

export function IndiaFootprintMap({
  symbol,
  companyName,
}: {
  symbol: string;
  companyName: string;
}) {
  const footprint = STOCK_FOOTPRINTS[symbol.toUpperCase()];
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
          <span className="h-2.5 w-2.5 rounded-full bg-[#43B36A]" />
          HQ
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

          {/* Pulsing fading radar ring around solid green HQ dot */}
          <circle
            cx={hqCoords[0]}
            cy={hqCoords[1]}
            r="5.5"
            fill="none"
            stroke="#43B36A"
            strokeWidth="1.5"
          >
            <animate
              attributeName="r"
              from="5.5"
              to="18"
              dur="2.2s"
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              from="0.75"
              to="0"
              dur="2.2s"
              repeatCount="indefinite"
            />
          </circle>
          {/* Solid green HQ dot (no border) */}
          <circle
            cx={hqCoords[0]}
            cy={hqCoords[1]}
            r="5"
            fill="#43B36A"
          />
        </svg>
      </div>
    </div>
  );
}
