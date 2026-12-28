export type SectorMoodBucket = "motion" | "waking" | "holding" | "pressure";

export interface SectorIndexPoint {
  d: string; // YYYY-MM-DD
  v: number; // rebased to 100 at start of 5Y window
}

export interface SectorCompanyCard {
  symbol: string;
  shortName: string;
  companyName: string;
  price: number | null;
  mcapCr: number;
  sectorSharePct: number;
  pe: number | null;
  roe: number | null;
  revGrowth: number | null;
  margin: number | null;
  rs6m: number | null;
  from52w: number | null;
  stage: number | null;
}

export interface SectorDossier {
  name: string;
  shortName: string;
  slug: string;
  count: number;
  totalMarketCapCr: number;
  mcapWeightPct: number;
  top3SharePct: number;
  moodBucket: SectorMoodBucket;
  moodLabel: string;
  headline: string;
  medianPe: number | null;
  medianPb: number | null;
  medianRoe: number | null;
  medianRevGrowth: number | null;
  medianMargin: number | null;
  medianRs6m: number | null;
  medianFrom52w: number | null;
  medianDivYield: number | null;
  stage1: number;
  stage2: number;
  stage3: number;
  stage4: number;
  advancingPct: number;
  decliningPct: number;
  ret1y: number | null;
  ret3y: number | null;
  ret5y: number | null;
  series: SectorIndexPoint[];
  leaders: SectorCompanyCard[];
  topMomentum: SectorCompanyCard[];
  deepestPullbacks: SectorCompanyCard[];
}

export interface IndexSlice {
  sector: string;
  shortName: string;
  weightPct: number;
}

export interface IndexHolding {
  symbol: string;
  shortName: string;
  companyName: string;
  price: number | null;
  weightPct: number;
  rs6m: number | null;
}

export interface IndexAnatomy {
  id: "NIFTY50" | "NIFTYNEXT50" | "NIFTY500";
  name: string;
  subtitle: string;
  count: number;
  totalMarketCapCr: number;
  medianPe: number | null;
  medianRoe: number | null;
  medianRevGrowth: number | null;
  advancingPct: number;
  decliningPct: number;
  stage1: number;
  stage2: number;
  stage3: number;
  stage4: number;
  slices: IndexSlice[];
  topHoldings: IndexHolding[];
  series: SectorIndexPoint[];
}

export interface MarketBaseline {
  asOfDate: string;
  totalStocks: number;
  totalSectors: number;
  totalMarketCapCr: number;
  medianPe: number | null;
  medianRoe: number | null;
  medianRevGrowth: number | null;
  medianMargin: number | null;
  advancingPct: number;
  benchSeries: SectorIndexPoint[];
  benchRet1y: number | null;
  benchRet3y: number | null;
  benchRet5y: number | null;
}

export interface SectorsPagePayload {
  baseline: MarketBaseline;
  indices: IndexAnatomy[];
  sectors: SectorDossier[];
}

export function stripCompanySuffix(name: string): string {
  return name
    .replace(/\s+(Limited|Ltd\.?)$/i, "")
    .replace(/\.+$/, "")
    .trim();
}

export function shortSectorLabel(name: string): string {
  const map: Record<string, string> = {
    "Financial Services": "Financials",
    "Automobile and Auto Components": "Auto",
    "Fast Moving Consumer Goods": "FMCG",
    "Information Technology": "IT",
    "Oil Gas & Consumable Fuels": "Energy & Oil",
    "Metals & Mining": "Metals",
    "Media Entertainment & Publication": "Media",
    "Construction Materials": "Cement",
    "Consumer Durables": "Durables",
    "Consumer Services": "Consumer",
    "Capital Goods": "Capital Goods",
    Telecommunication: "Telecom",
  };
  return map[name] ?? name;
}

export function sectorSlug(name: string): string {
  const short: Record<string, string> = {
    "Information Technology": "IT",
    "Financial Services": "Banks",
    "Automobile and Auto Components": "Auto",
    "Fast Moving Consumer Goods": "FMCG",
    "Oil Gas & Consumable Fuels": "Energy",
    "Metals & Mining": "Metals",
    Healthcare: "Healthcare",
    "Capital Goods": "CapitalGoods",
    Chemicals: "Chemicals",
    Power: "Power",
    "Consumer Services": "Consumer",
    "Consumer Durables": "Durables",
    Realty: "Realty",
    Telecommunication: "Telecom",
    "Construction Materials": "Cement",
    Construction: "Construction",
    Services: "Services",
    Textiles: "Textiles",
    "Media Entertainment & Publication": "Media",
    Diversified: "Diversified",
  };
  return short[name] ?? name.replace(/[^a-zA-Z0-9]+/g, "");
}

/** Consistent, memorable museum color for each sector across all Three Indias bars */
export const SECTOR_COLOR_MAP: Record<string, string> = {
  "Financial Services": "#2b5c8f",
  "Information Technology": "#2a8c82",
  "Oil Gas & Consumable Fuels": "#c98a2e",
  "Capital Goods": "#5b629c",
  "Automobile and Auto Components": "#3a8f5e",
  Healthcare: "#348aa7",
  "Fast Moving Consumer Goods": "#8a5a8c",
  "Metals & Mining": "#b85d3b",
  Power: "#b59a32",
  "Consumer Services": "#4a7a5c",
  Telecommunication: "#6d598a",
  Chemicals: "#3e7885",
  "Consumer Durables": "#9e5c5c",
  Realty: "#7b6c4f",
  "Construction Materials": "#68737d",
  Construction: "#856a46",
  Services: "#4d6d82",
  Textiles: "#7d5466",
  "Media Entertainment & Publication": "#6e5c78",
  Diversified: "#5a5a63",
  Others: "#42424a",
};

export function getSectorColor(sectorName: string): string {
  return SECTOR_COLOR_MAP[sectorName] ?? "#52525b";
}
