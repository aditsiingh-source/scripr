import type { IndexStockSummary, StockDetail, ValuationBand } from "./types";
import { fmtCroreCompact, fmtMultiple, fmtPct, fmtPrice } from "./format";

export const SEBI_DISCLAIMER =
  "Personal study notes only · Not SEBI-registered investment advice";

export type SignalTone = "bull" | "info" | "warn" | "bear";

export type StudyLens = "studying" | "watching" | "passing";

export const STUDY_LENS_META: Record<
  StudyLens,
  { label: string; short: string; tone: SignalTone }
> = {
  studying: { label: "Studying Closely", short: "Studying", tone: "bull" },
  watching: { label: "Keeping an Eye", short: "Watching", tone: "warn" },
  passing: { label: "Sitting Out", short: "Sitting Out", tone: "bear" },
};

export interface WordyReflection {
  lens: StudyLens;
  angle: string;
  highlight: string;
  body: string;
}

export type PriceTagLabel =
  | "On Sale"
  | "Fairly Priced"
  | "Getting Rich"
  | "Priced for Perfection";

export type TrendMoodLabel =
  | "Rising Uptrend"
  | "Building a Base"
  | "Losing Steam"
  | "Downtrend";

export type RsiLabel = "Oversold" | "Calm" | "Neutral" | "Hot";

export interface PriceTagVerdict {
  label: PriceTagLabel;
  tone: SignalTone;
  multipleText: string;
  medianText: string;
  percentile: number | null;
  band: ValuationBand | null;
  metricName: string;
}

export interface TrendMoodVerdict {
  mood: TrendMoodLabel;
  tone: SignalTone;
  rsiLabel: RsiLabel;
  summary: string;
}

const SECTOR_ART_MAP: Record<string, string> = {
  "Financial Services": "/art/statue-finance.jpg",
  "Information Technology": "/art/statue-tech.jpg",
  Telecommunication: "/art/statue-tech.jpg",
  "Consumer Durables": "/art/statue-consumer.jpg",
  "Consumer Services": "/art/statue-consumer.jpg",
  "Fast Moving Consumer Goods": "/art/statue-consumer.jpg",
  Services: "/art/statue-consumer.jpg",
  Healthcare: "/art/statue-health.jpg",
  "Automobile and Auto Components": "/art/statue-auto.jpg",
  "Oil Gas & Consumable Fuels": "/art/statue-energy.jpg",
  Power: "/art/statue-energy.jpg",
  "Metals & Mining": "/art/statue-energy.jpg",
  "Capital Goods": "/art/statue-energy.jpg",
  Construction: "/art/statue-energy.jpg",
  "Construction Materials": "/art/statue-energy.jpg",
};

export function getSectorArt(nseIndustry: string): string {
  if (SECTOR_ART_MAP[nseIndustry]) {
    return SECTOR_ART_MAP[nseIndustry];
  }
  const key = nseIndustry.toLowerCase();
  if (key.includes("financ") || key.includes("bank") || key.includes("insur")) {
    return "/art/statue-finance.jpg";
  }
  if (key.includes("tech") || key.includes("soft") || key.includes("telecom") || key.includes("it")) {
    return "/art/statue-tech.jpg";
  }
  if (key.includes("health") || key.includes("pharma") || key.includes("hosp")) {
    return "/art/statue-health.jpg";
  }
  if (key.includes("auto") || key.includes("motor") || key.includes("vehicle")) {
    return "/art/statue-auto.jpg";
  }
  if (key.includes("consum") || key.includes("retail") || key.includes("fmcg") || key.includes("service")) {
    return "/art/statue-consumer.jpg";
  }
  return "/art/statue-energy.jpg";
}

export function shortCompanyName(name: string): string {
  if (!name) return "";
  if (/^adani\s+ports/i.test(name.trim())) return "Adani Ports";
  return name
    .replace(/\s*\(India\)\s*(Limited|Ltd\.?)$/i, " India")
    .replace(/[\s,]+(Private\s+)?(Limited|Ltd\.?)$/i, "")
    .replace(/\.+$/, "")
    .trim();
}

const FLAGSHIP_HOOKS: Record<string, string> = {
  HDFCBANK:
    "India's largest private bank quietly absorbing a historic merger into steady compounding.",
  TCS: "The IT giant printing cash for decades — now facing its biggest AI reinvention test.",
  RELIANCE:
    "Oil refinery, 5G telecom titan, and retail empire bundled under one Indian roof.",
  ETERNAL:
    "Food delivery meets 10-minute commerce in India's boldest consumer-habit bet.",
  TITAN:
    "Turning India's timeless love for gold and watches into an unmatched retail moat.",
  ICICIBANK:
    "Clean loan book, sharp digital banking, and one of India's most trusted franchises.",
  INFY: "Global software powerhouse turning enterprise complexity into high-margin recurring fees.",
  BAJFINANCE:
    "The consumer lending engine wired into millions of Indian checkouts and EMIs.",
  INDIGO:
    "India's low-cost sky highway carrying more than half the nation's domestic flyers.",
  SUNPHARMA:
    "From domestic prescriptions to global specialty drugs — India's pharma heavyweight.",
};

function zoneToPricePhrase(zone: string | null | undefined): string | null {
  switch (zone) {
    case "Cheap":
      return "trading near historic lower-range levels";
    case "Fair":
      return "sitting near its typical price tag";
    case "Rich":
      return "priced a notch above its usual range";
    case "Expensive":
      return "priced for strong execution ahead";
    default:
      return null;
  }
}

function buildFallbackHook(opts: {
  symbol: string;
  nseIndustry: string;
  lifecycleStage: string;
  weinsteinStageNumber: number | null;
  revenueGrowthPct: number | null;
  roePct: number | null;
  dividendYieldPct: number | null;
  valZone?: string | null;
}): string {
  const sector = opts.nseIndustry.toLowerCase();
  const pricePhrase = zoneToPricePhrase(opts.valZone);

  if (opts.weinsteinStageNumber === 2 && opts.roePct !== null && opts.roePct >= 18) {
    return `High-return ${sector} leader riding a steady uptrend with ${fmtPct(opts.roePct, false, 0)} return on equity.`;
  }
  if (
    opts.revenueGrowthPct !== null &&
    opts.revenueGrowthPct >= 18 &&
    opts.revenueGrowthPct <= 60
  ) {
    return `Fast-growing ${sector} story compounding revenue at ${fmtPct(opts.revenueGrowthPct, true, 0)} YoY${pricePhrase ? `, ${pricePhrase}` : ""}.`;
  }
  if (opts.dividendYieldPct !== null && opts.dividendYieldPct >= 2.5) {
    return `Cash-returning ${sector} franchise yielding ${fmtPct(opts.dividendYieldPct, false, 1)}${pricePhrase ? `, ${pricePhrase}` : ""}.`;
  }
  if (opts.weinsteinStageNumber === 4) {
    return `${opts.nseIndustry} heavyweight working through a rough patch${pricePhrase ? ` — ${pricePhrase}` : ""}.`;
  }
  if (opts.weinsteinStageNumber === 1) {
    return `${opts.nseIndustry} player building a patient base${pricePhrase ? ` while ${pricePhrase}` : ""}.`;
  }
  if (opts.weinsteinStageNumber === 3) {
    return `Well-known ${sector} leader showing signs of catching its breath after a run.`;
  }
  if (pricePhrase) {
    return `${opts.nseIndustry} franchise in ${opts.lifecycleStage.toLowerCase()} mode, ${pricePhrase}.`;
  }
  return `One of India's flagship ${sector} businesses tracked inside the Nifty 100.`;
}

export function getStockHook(
  stock: Pick<StockDetail, "meta" | "market" | "health" | "stage_analysis" | "valuation_bands">
): string {
  const sym = stock.meta.symbol.toUpperCase();
  if (FLAGSHIP_HOOKS[sym]) {
    return FLAGSHIP_HOOKS[sym];
  }
  const priceTag = getPriceTagVerdict(stock);
  const zone = priceTag.band?.zone ?? null;
  return buildFallbackHook({
    symbol: sym,
    nseIndustry: stock.meta.nse_industry,
    lifecycleStage: stock.stage_analysis.lifecycle.stage,
    weinsteinStageNumber: stock.stage_analysis.weinstein.stage_number,
    revenueGrowthPct: stock.meta.is_financial ? null : stock.health.revenue_growth_yoy_pct,
    roePct: stock.health.roe_pct,
    dividendYieldPct: stock.market.dividend_yield_pct,
    valZone: zone,
  });
}

export function getStockHookFromSummary(
  s: IndexStockSummary,
  valZone?: string | null
): string {
  const sym = s.symbol.toUpperCase();
  if (FLAGSHIP_HOOKS[sym]) {
    return FLAGSHIP_HOOKS[sym];
  }
  return buildFallbackHook({
    symbol: sym,
    nseIndustry: s.nse_industry,
    lifecycleStage: s.lifecycle_stage,
    weinsteinStageNumber: s.weinstein_stage_number,
    revenueGrowthPct: s.is_financial ? null : s.revenue_growth_yoy_pct,
    roePct: s.roe_pct,
    dividendYieldPct: s.dividend_yield_pct,
    valZone,
  });
}

export interface CompanyOverview {
  paragraph: string;
  foundedYear: string | null;
  branches: string | null;
}

export function extractCompanyOverview(summary: string | null): CompanyOverview {
  if (!summary || !summary.trim()) {
    return {
      paragraph: "Core Nifty 100 operating business serving customers across India.",
      foundedYear: null,
      branches: null,
    };
  }

  const text = summary.replace(/\s+/g, " ").trim();

  // Extract origin year if mentioned (incorporated/founded/established in YYYY)
  const yearMatch = text.match(/(?:incorporated|founded|established)\s+in\s+(\d{4})/i);
  const foundedYear = yearMatch ? yearMatch[1] : null;

  // Extract branch count only if explicitly present in the source text
  const branchMatch = text.match(/(\d[\d,]*)\s+(?:retail\s+|domestic\s+)?branches/i);
  const branches = branchMatch ? branchMatch[1] : null;

  // Build concise, non-repetitive paragraph where every sentence adds distinct meaning
  const rawSentences = text
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20)
    .filter((s) => !/^(the company was (formerly|incorporated|founded)|it was (incorporated|founded|established)|headquartered in)/i.test(s));

  const tokenSet = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, "")
        .split(/\s+/)
        .filter((w) => w.length > 3 && !["that", "this", "with", "from", "into", "their", "which", "also", "other", "such", "india", "indian", "limited", "company", "services", "products", "business", "provides", "offers", "operates"].includes(w))
    );

  const isRedundant = (candidate: string, chosen: string[]) => {
    const cSet = tokenSet(candidate);
    if (cSet.size === 0) return true;
    for (const prev of chosen) {
      const pSet = tokenSet(prev);
      let overlap = 0;
      for (const w of cSet) if (pSet.has(w)) overlap++;
      if (overlap / Math.min(cSet.size, pSet.size || 1) >= 0.55) return true;
    }
    return false;
  };

  const picked: string[] = [];
  let wordCount = 0;
  for (const s of rawSentences) {
    if (picked.length > 0 && isRedundant(s, picked)) continue;
    const tokens = s.split(/\s+/);
    if (picked.length === 0 || wordCount + tokens.length <= 58) {
      picked.push(s);
      wordCount += tokens.length;
    } else {
      break;
    }
    if (picked.length >= 2 && wordCount >= 28) break;
  }

  let paragraph = picked.join(" ").trim();
  if (paragraph && !/[.!?]$/.test(paragraph)) paragraph += ".";
  if (!paragraph) {
    paragraph = "Core Indian operating business serving customers nationwide.";
  }

  return { paragraph, foundedYear, branches };
}

export function extractBusinessHighlights(summary: string | null): string[] {
  if (!summary || !summary.trim()) {
    return [
      "Core Nifty 100 operating business with established market presence across India.",
      "Financial disclosures are tracked from local audited annual and quarterly snapshots.",
      "Review the revenue trend and margin history below to gauge business consistency.",
    ];
  }

  const normalized = summary.replace(/\s+/g, " ").trim();
  const sentences = normalized
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 28)
    .filter((s) => !/^the company was (formerly|incorporated|founded)/i.test(s));

  const picked: string[] = [];
  for (const s of sentences) {
    if (picked.length >= 3) break;
    const clean =
      s.length > 105 ? `${s.slice(0, 102).replace(/[\s,;:-]+\S*$/, "")}…` : s;
    picked.push(clean);
  }

  if (picked.length === 0) {
    const fallback = normalized.length > 220 ? `${normalized.slice(0, 217)}…` : normalized;
    return [fallback];
  }

  return picked;
}

function interpolatePercentile(value: number, band: ValuationBand): number {
  const pts: [number, number][] = [
    [band.q10, 10],
    [band.q30, 30],
    [band.q50, 50],
    [band.q70, 70],
    [band.q90, 90],
  ];
  if (value <= pts[0][0]) {
    const span = Math.max(pts[1][0] - pts[0][0], 0.001);
    return Math.max(2, Math.min(10, 10 - ((pts[0][0] - value) / span) * 8));
  }
  if (value >= pts[4][0]) {
    const span = Math.max(pts[4][0] - pts[3][0], 0.001);
    return Math.max(90, Math.min(98, 90 + ((value - pts[4][0]) / span) * 8));
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const [v0, p0] = pts[i];
    const [v1, p1] = pts[i + 1];
    if (value >= v0 && value <= v1) {
      const denom = v1 - v0;
      if (denom <= 0) return (p0 + p1) / 2;
      return p0 + ((value - v0) / denom) * (p1 - p0);
    }
  }
  return 50;
}

export function getPriceTagVerdict(
  stock: Pick<StockDetail, "meta" | "market" | "valuation_bands">
): PriceTagVerdict {
  const vb = stock.valuation_bands;
  const preferred: { band: ValuationBand | null | undefined; metricName: string }[] = stock.meta
    .is_financial
    ? [
        { band: vb?.pb, metricName: "P/B" },
        { band: vb?.pe, metricName: "P/E" },
        { band: vb?.ps, metricName: "P/S" },
      ]
    : [
        { band: vb?.pe, metricName: "P/E" },
        { band: vb?.pb, metricName: "P/B" },
        { band: vb?.ps, metricName: "P/S" },
      ];

  const chosen = preferred.find((item) => item.band && Number.isFinite(item.band.current));
  const band = chosen?.band ?? null;
  const metricName = chosen?.metricName ?? (stock.meta.is_financial ? "P/B" : "P/E");

  if (!band) {
    const fallbackMult = stock.meta.is_financial
      ? stock.market.price_to_book
      : stock.market.trailing_pe;
    return {
      label: "Fairly Priced",
      tone: "info",
      multipleText: fallbackMult !== null ? `${fmtMultiple(fallbackMult, 1)} ${metricName}` : "—",
      medianText: "5Y median unavailable",
      percentile: null,
      band: null,
      metricName,
    };
  }

  const pct = Math.round(interpolatePercentile(band.current, band));
  let label: PriceTagLabel;
  let tone: SignalTone;

  switch (band.zone) {
    case "Cheap":
      label = "On Sale";
      tone = "bull";
      break;
    case "Fair":
      label = "Fairly Priced";
      tone = "info";
      break;
    case "Rich":
      label = "Getting Rich";
      tone = "warn";
      break;
    case "Expensive":
      label = "Priced for Perfection";
      tone = "bear";
      break;
    default:
      label = "Fairly Priced";
      tone = "info";
  }

  return {
    label,
    tone,
    multipleText: `${fmtMultiple(band.current, 1)} ${metricName}`,
    medianText: `${fmtMultiple(band.q50, 1)} typical`,
    percentile: pct,
    band,
    metricName,
  };
}

export function getTrendMood(
  weinstein: StockDetail["stage_analysis"]["weinstein"]
): TrendMoodVerdict {
  const rsi = weinstein.rsi14 ?? null;
  let rsiLabel: RsiLabel = "Neutral";
  if (rsi !== null) {
    if (rsi < 30) rsiLabel = "Oversold";
    else if (rsi < 45) rsiLabel = "Calm";
    else if (rsi <= 68) rsiLabel = "Neutral";
    else rsiLabel = "Hot";
  }

  const diff = weinstein.ma30w_pct_diff;
  const rs6 = weinstein.rs_6m_vs_nifty_pct;
  const diffPhrase =
    diff !== null
      ? `${Math.abs(diff).toFixed(1)}% ${diff >= 0 ? "above" : "below"} its 30-week trend`
      : "tracking near its long-term average";
  const rsPhrase =
    rs6 !== null
      ? rs6 >= 0
        ? `, pacing ahead of Nifty by ${fmtPct(rs6, true, 1)} over 6M.`
        : `, trailing Nifty by ${Math.abs(rs6).toFixed(1)}% over 6M.`
      : ".";

  switch (weinstein.stage_number) {
    case 2:
      return {
        mood: "Rising Uptrend",
        tone: "bull",
        rsiLabel,
        summary: `Momentum leans upward — trading ${diffPhrase}${rsPhrase}`,
      };
    case 1:
      return {
        mood: "Building a Base",
        tone: "info",
        rsiLabel,
        summary: `Moving sideways patiently — ${diffPhrase}${rsPhrase}`,
      };
    case 3:
      return {
        mood: "Losing Steam",
        tone: "warn",
        rsiLabel,
        summary: `Momentum is cooling after a climb — ${diffPhrase}${rsPhrase}`,
      };
    case 4:
      return {
        mood: "Downtrend",
        tone: "bear",
        rsiLabel,
        summary: `Price trend remains soft — ${diffPhrase}${rsPhrase}`,
      };
    default:
      return {
        mood: "Building a Base",
        tone: "info",
        rsiLabel,
        summary: `Limited trend history right now — ${diffPhrase}${rsPhrase}`,
      };
  }
}

export function getWordyReflections(stock: StockDetail): WordyReflection[] {
  const name = shortCompanyName(stock.meta.company_name);
  const price = fmtPrice(stock.market.current_price);
  const mcap = fmtCroreCompact(stock.market.market_cap_cr);
  const isFin = stock.meta.is_financial;
  const sector = stock.meta.nse_industry.toLowerCase();
  const priceTag = getPriceTagVerdict(stock);
  const trend = getTrendMood(stock.stage_analysis.weinstein);

  const pm = stock.health.profit_margin_pct;
  const roe = stock.health.roe_pct;
  const growth = stock.health.revenue_growth_yoy_pct;
  const divYield = stock.market.dividend_yield_pct;
  const rs6 = stock.stage_analysis.weinstein.rs_6m_vs_nifty_pct;
  const offHigh = stock.stage_analysis.weinstein.pct_from_52w_high;

  // NEVER cite Yahoo's distorted revenue growth for banks/financials (or outlier spikes >60%)
  const safeGrowth =
    !isFin && growth !== null && Number.isFinite(growth) && Math.abs(growth) <= 60
      ? growth
      : null;

  const coreMetricPhrase = isFin
    ? pm !== null && roe !== null
      ? `a ${fmtPct(pm, false, 1)} net margin alongside ${fmtPct(roe, false, 1)} ROE`
      : pm !== null
        ? `a ${fmtPct(pm, false, 1)} net margin across a ${mcap} franchise`
        : roe !== null
          ? `${fmtPct(roe, false, 1)} return on equity on a ${mcap} franchise`
          : `a durable ${mcap} balance sheet in Indian ${sector}`
    : safeGrowth !== null && safeGrowth > 0 && roe !== null
      ? `${fmtPct(safeGrowth, true, 1)} revenue growth paired with ${fmtPct(roe, false, 1)} ROE`
      : safeGrowth !== null && safeGrowth > 0
        ? `${fmtPct(safeGrowth, true, 1)} YoY revenue growth across a ${mcap} footprint`
        : roe !== null
          ? `${fmtPct(roe, false, 1)} return on equity from an established ${sector} business`
          : `a ${mcap} operating footprint with audited cash-flow history`;

  const valuationPhrase =
    priceTag.band !== null
      ? `${priceTag.multipleText} versus its ${priceTag.medianText}`
      : priceTag.multipleText !== "—"
        ? `roughly ${priceTag.multipleText}`
        : `its current market valuation`;

  const rsNote =
    rs6 !== null
      ? rs6 >= 0
        ? `running ${fmtPct(rs6, true, 1)} ahead of the Nifty over six months`
        : `trailing the Nifty by ${Math.abs(rs6).toFixed(1)}% over six months`
      : `still finding its footing against the broader index`;

  const offHighNote =
    offHigh !== null && offHigh <= -1
      ? `${Math.abs(offHigh).toFixed(1)}% below its 52-week high`
      : `close to its 52-week high`;

  const divNote =
    divYield !== null && divYield >= 0.8
      ? ` while returning a ${fmtPct(divYield, false, 1)} dividend yield`
      : "";

  // 1. Business Lens (studying) — solidly 50–68 words across all 50 stocks
  const studyingHighlight = isFin
    ? `resilient franchises rarely look urgent when expectations are calm`
    : `business durability usually shows up before headlines catch up`;
  const studyingBody = `At ${price}, ${name} commands ${mcap} with ${coreMetricPhrase}${divNote}. Trading near ${valuationPhrase}, the stock reads as ${trend.mood.toLowerCase()} rather than headline-driven. My focus stays simple: ${studyingHighlight}, so I am tracking execution over the next few quarters instead of weekly swings.`;

  // 2. Patience Lens (watching) — solidly 50–68 words across all 50 stocks
  const watchingHighlight = `waiting for clearer evidence before spending real attention`;
  const watchingBody = `${name} is a flagship ${sector} franchise, yet the chart looks patient right now — ${offHighNote} and ${rsNote}. Around ${valuationPhrase}, neither extreme optimism nor deep pessimism stands out. For now I am ${watchingHighlight}: watching margins, demand, and whether price builds a steadier base.`;

  // 3. Skeptical Lens (passing) — solidly 50–68 words across all 50 stocks
  const passingHighlight = `a good company and an easy thesis are two different things`;
  const passingBody = `It is easy to admire ${name} at ${mcap}, especially given its brand recall at ${price}. Stepping back, though, the stock reads ${priceTag.label.toLowerCase()} near ${valuationPhrase} while momentum sits in ${trend.mood.toLowerCase()}. That reminds me ${passingHighlight}, so I am sitting out this chapter until fresh results arrive.`;

  return [
    {
      lens: "studying",
      angle: "Business Lens",
      highlight: studyingHighlight,
      body: studyingBody,
    },
    {
      lens: "watching",
      angle: "Patience Lens",
      highlight: watchingHighlight,
      body: watchingBody,
    },
    {
      lens: "passing",
      angle: "Skeptical Lens",
      highlight: passingHighlight,
      body: passingBody,
    },
  ];
}
