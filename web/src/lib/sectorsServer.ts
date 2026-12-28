import { getNifty500Benchmark, getNiftyIndex, getStockDetail } from "./data";
import {
  sectorSlug,
  shortSectorLabel,
  stripCompanySuffix,
  type IndexAnatomy,
  type IndexSlice,
  type MarketBaseline,
  type SectorCompanyCard,
  type SectorDossier,
  type SectorIndexPoint,
  type SectorMoodBucket,
  type SectorsPagePayload,
} from "./sectorsTypes";
import type { IndexStockSummary, StockDetail } from "./types";

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const val = sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Math.round(val * 10) / 10;
}

function cleanFilter(
  items: IndexStockSummary[],
  getter: (s: IndexStockSummary) => number | null | undefined,
  min: number,
  max: number
): number[] {
  const out: number[] = [];
  for (const s of items) {
    const v = getter(s);
    if (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max) {
      out.push(v);
    }
  }
  return out;
}

function downsampleDates(dates: string[], maxPts: number): string[] {
  if (dates.length <= maxPts) return dates;
  const out: string[] = [];
  const step = (dates.length - 1) / (maxPts - 1);
  for (let i = 0; i < maxPts; i++) {
    const idx = i === maxPts - 1 ? dates.length - 1 : Math.round(i * step);
    const d = dates[idx];
    if (out.length === 0 || out[out.length - 1] !== d) {
      out.push(d);
    }
  }
  return out;
}

function nearestPriceOnOrBefore(
  series: { date: string; close: number }[],
  target: string
): number | null {
  if (series.length === 0) return null;
  let lo = 0;
  let hi = series.length - 1;
  let best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (series[mid].date <= target) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (best === -1) return null;
  return series[best].close;
}

function extractMergedSeries(stock: StockDetail): { date: string; close: number }[] {
  const byDate = new Map<string, { close: number; src: "vb" | "pw" }>();
  for (const pt of stock.valuation_bands?.series ?? []) {
    if (pt.date && typeof pt.close === "number" && Number.isFinite(pt.close) && pt.close > 0) {
      byDate.set(pt.date, { close: pt.close, src: "vb" });
    }
  }
  for (const bar of stock.price_history_weekly ?? []) {
    if (bar.date && typeof bar.close === "number" && Number.isFinite(bar.close) && bar.close > 0) {
      byDate.set(bar.date, { close: bar.close, src: "pw" });
    }
  }
  const raw = Array.from(byDate.entries())
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([date, v]) => ({ date, close: v.close, src: v.src }));

  if (raw.length < 2) {
    return raw.map(({ date, close }) => ({ date, close }));
  }

  // Walk backward from the latest split-adjusted close to repair unadjusted split/bonus cliffs
  // (e.g., 4:1 / 5:1 splits across the valuation_bands -> price_history_weekly boundary).
  const adjusted: { date: string; close: number }[] = new Array(raw.length);
  let factor = 1;
  adjusted[raw.length - 1] = { date: raw[raw.length - 1].date, close: raw[raw.length - 1].close };

  for (let i = raw.length - 2; i >= 0; i--) {
    const prev = raw[i];
    const next = raw[i + 1];
    const ratio = next.close / prev.close;
    const gapDays =
      (new Date(`${next.date}T00:00:00`).getTime() - new Date(`${prev.date}T00:00:00`).getTime()) /
      86400000;
    const isFeedSeam = prev.src !== next.src;

    const isSplitCliff =
      (isFeedSeam && gapDays <= 35 && (ratio <= 0.55 || ratio >= 1.85)) ||
      (gapDays <= 21 && (ratio <= 0.30 || ratio >= 3.2));

    if (isSplitCliff && Number.isFinite(ratio) && ratio > 0) {
      factor *= ratio;
    }
    adjusted[i] = { date: prev.date, close: prev.close * factor };
  }

  return adjusted;
}

function calcPeriodReturn(series: SectorIndexPoint[], years: number): number | null {
  if (series.length < 2) return null;
  const last = series[series.length - 1];
  const endDt = new Date(`${last.d}T00:00:00`);
  if (Number.isNaN(endDt.getTime())) return null;
  endDt.setFullYear(endDt.getFullYear() - years);
  const cutoff = endDt.toISOString().slice(0, 10);

  let startPt = series[0];
  for (const pt of series) {
    if (pt.d >= cutoff) {
      startPt = pt;
      break;
    }
  }
  // Require at least 60% of requested span to report a return
  const actualMs = new Date(`${last.d}T00:00:00`).getTime() - new Date(`${startPt.d}T00:00:00`).getTime();
  const minMs = years * 365.25 * 86400 * 1000 * 0.6;
  if (actualMs < minMs || startPt.v <= 0) return null;
  return Math.round(((last.v / startPt.v) - 1) * 1000) / 10;
}

function classifyMood(
  advancingPct: number,
  decliningPct: number,
  medianRs6m: number | null,
  medianFrom52w: number | null
): { bucket: SectorMoodBucket; label: string } {
  const rs = medianRs6m ?? 0;
  const dd = medianFrom52w ?? -20;

  if (advancingPct >= 42 || (advancingPct >= 30 && rs >= 3)) {
    return { bucket: "motion", label: "Going Strong" };
  }
  if (decliningPct >= 52 || (rs <= -8 && advancingPct < 24)) {
    return { bucket: "pressure", label: "Cooling Off" };
  }
  if (rs >= -3 && dd >= -22 && advancingPct >= 22) {
    return { bucket: "waking", label: "Starting to Recover" };
  }
  return { bucket: "holding", label: "Mixed Bag" };
}

function buildSectorHeadline(
  name: string,
  mcapWeightPct: number,
  medianPe: number | null,
  marketPe: number | null,
  advancingPct: number,
  medianRevGrowth: number | null,
  top3SharePct: number
): string {
  const short = shortSectorLabel(name);
  const scale =
    mcapWeightPct >= 15
      ? `India's heaviest market pillar (${mcapWeightPct.toFixed(1)}% of Nifty 500)`
      : mcapWeightPct >= 6
        ? `A core Nifty 500 heavyweight (${mcapWeightPct.toFixed(1)}% weight)`
        : `${mcapWeightPct.toFixed(1)}% of Nifty 500, with top 3 names holding ${top3SharePct.toFixed(0)}% of the sector`;

  let valNote = "";
  if (medianPe !== null && marketPe !== null) {
    if (medianPe <= marketPe * 0.85) {
      valNote = `pricing calmer than the market (${medianPe.toFixed(1)}× vs ${marketPe.toFixed(1)}× P/E)`;
    } else if (medianPe >= marketPe * 1.2) {
      valNote = `carrying a premium multiple (${medianPe.toFixed(1)}× vs ${marketPe.toFixed(1)}× market P/E)`;
    } else {
      valNote = `priced close to the market median (${medianPe.toFixed(1)}× P/E)`;
    }
  } else if (medianRevGrowth !== null) {
    valNote = `growing revenue at ${medianRevGrowth >= 0 ? "+" : ""}${medianRevGrowth.toFixed(1)}% YoY`;
  }

  const breadthNote =
    advancingPct >= 42
      ? `while ${advancingPct}% of ${short} stocks trend higher`
      : advancingPct <= 22
        ? `with only ${advancingPct}% of stocks currently advancing`
        : `with ${advancingPct}% of constituents in an uptrend`;

  return valNote ? `${scale} — ${valNote}, ${breadthNote}.` : `${scale}, ${breadthNote}.`;
}

function buildWeightedSeries(
  stocks: IndexStockSummary[],
  backboneDates: string[],
  limit = 25
): SectorIndexPoint[] {
  if (backboneDates.length < 2) return [];
  const sorted = [...stocks]
    .sort((a, b) => (b.market_cap_cr ?? 0) - (a.market_cap_cr ?? 0))
    .slice(0, limit);

  const constituents = sorted
    .map((s) => {
      const detail = getStockDetail(s.symbol);
      const series = detail ? extractMergedSeries(detail) : [];
      const latestClose = series.length > 0 ? series[series.length - 1].close : 0;
      return {
        mcap: Math.max(1, s.market_cap_cr ?? 1),
        series,
        latestClose,
      };
    })
    .filter((c) => c.series.length >= 10 && c.latestClose > 0);

  if (constituents.length === 0) return [];
  const startCutoff = backboneDates[Math.min(5, backboneDates.length - 1)];
  const longLived = constituents.filter((c) => c.series[0].date <= startCutoff);
  const activePool = longLived.length > 0 ? longLived : constituents;

  // True historical market-cap-weighted index (zero hindsight multibagger bias):
  // Stock i's implied historical market cap at date d is mcap_now * (close(d) / latestClose).
  // Summing across a fixed pool and rebasing to 100 at t0 gives the exact buy-and-hold cap-weighted curve.
  const out: SectorIndexPoint[] = [];
  for (const d of backboneDates) {
    let totalHistoricalMcap = 0;
    for (const c of activePool) {
      const cur = nearestPriceOnOrBefore(c.series, d) ?? c.series[0].close;
      if (cur > 0) {
        totalHistoricalMcap += c.mcap * (cur / c.latestClose);
      }
    }
    if (totalHistoricalMcap > 0) {
      out.push({ d, v: totalHistoricalMcap });
    }
  }
  if (out.length > 0 && out[0].v > 0) {
    const f0 = out[0].v;
    for (const pt of out) {
      pt.v = Math.round((pt.v / f0) * 1000) / 10;
    }
  }
  return out;
}

const SECTOR_OVERRIDES: Record<string, string> = {
  // Lone NSE "Diversified" constituent; core standalone business is oleochemicals & surfactants.
  GODREJIND: "Chemicals",
};

function resolvedSector(s: IndexStockSummary): string {
  return SECTOR_OVERRIDES[s.symbol] ?? s.nse_industry ?? "Other";
}

function buildIndexAnatomy(
  id: IndexAnatomy["id"],
  name: string,
  subtitle: string,
  stocks: IndexStockSummary[],
  backboneDates: string[],
  prebuiltSeries?: SectorIndexPoint[]
): IndexAnatomy {
  const totalMcap =
    stocks.reduce((acc, s) => acc + (s.market_cap_cr && s.market_cap_cr > 0 ? s.market_cap_cr : 0), 0) || 1;

  const bySector = new Map<string, number>();
  for (const s of stocks) {
    const m = s.market_cap_cr && s.market_cap_cr > 0 ? s.market_cap_cr : 0;
    const sec = resolvedSector(s);
    bySector.set(sec, (bySector.get(sec) ?? 0) + m);
  }

  const ranked = Array.from(bySector.entries())
    .map(([sector, mcap]) => ({
      sector,
      shortName: shortSectorLabel(sector),
      weightPct: (mcap / totalMcap) * 100,
    }))
    .sort((a, b) => b.weightPct - a.weightPct);

  const topSix = ranked.slice(0, 6);
  const othersRaw = ranked.slice(6).reduce((a, b) => a + b.weightPct, 0);

  const slices: IndexSlice[] = topSix.map((s) => ({
    sector: s.sector,
    shortName: s.shortName,
    weightPct: Math.round(s.weightPct * 10) / 10,
  }));
  if (othersRaw > 0.4) {
    const topSum = slices.reduce((a, b) => a + b.weightPct, 0);
    slices.push({
      sector: "Others",
      shortName: "Others",
      weightPct: Math.max(0.1, Math.round((100 - topSum) * 10) / 10),
    });
  }

  let stage1 = 0;
  let stage2 = 0;
  let stage3 = 0;
  let stage4 = 0;
  for (const s of stocks) {
    if (s.weinstein_stage_number === 1) stage1++;
    else if (s.weinstein_stage_number === 2) stage2++;
    else if (s.weinstein_stage_number === 3) stage3++;
    else if (s.weinstein_stage_number === 4) stage4++;
  }
  const stageTotal = Math.max(1, stage1 + stage2 + stage3 + stage4);

  const topHoldings = [...stocks]
    .sort((a, b) => (b.market_cap_cr ?? 0) - (a.market_cap_cr ?? 0))
    .slice(0, 5)
    .map((s) => ({
      symbol: s.symbol,
      shortName: stripCompanySuffix(s.company_name),
      companyName: s.company_name,
      price: s.current_price,
      weightPct: Math.round(((Math.max(0, s.market_cap_cr ?? 0) / totalMcap) * 1000)) / 10,
      rs6m: s.rs_6m_vs_nifty_pct,
    }));

  const series = prebuiltSeries ?? buildWeightedSeries(stocks, backboneDates, 50);

  return {
    id,
    name,
    subtitle,
    count: stocks.length,
    totalMarketCapCr: Math.round(totalMcap),
    medianPe: median(cleanFilter(stocks, (s) => s.trailing_pe, 0.5, 200)),
    medianRoe: median(cleanFilter(stocks, (s) => s.roe_pct, -80, 150)),
    medianRevGrowth: median(cleanFilter(stocks, (s) => s.revenue_growth_yoy_pct, -80, 250)),
    advancingPct: Math.round((stage2 / stageTotal) * 100),
    decliningPct: Math.round((stage4 / stageTotal) * 100),
    stage1,
    stage2,
    stage3,
    stage4,
    slices,
    topHoldings,
    series,
  };
}

let cachedPayload: { key: string; value: SectorsPagePayload } | null = null;

export function buildSectorsPagePayload(): SectorsPagePayload {
  const index = getNiftyIndex();
  const cacheKey = `${index.generated_at}:${index.count}`;
  if (cachedPayload && cachedPayload.key === cacheKey) {
    return cachedPayload.value;
  }

  const allStocks = index.stocks;
  const totalMarketCapCr =
    allStocks.reduce((acc, s) => acc + (s.market_cap_cr && s.market_cap_cr > 0 ? s.market_cap_cr : 0), 0) || 1;

  // Build 80-point 5Y backbone from Nifty 500 benchmark
  const rawBench = getNifty500Benchmark();
  const backboneDates = downsampleDates(
    rawBench.map((b) => b.date),
    80
  );

  const benchBase = rawBench.length > 0 ? rawBench[0].close : 1;
  const benchSeries: SectorIndexPoint[] = backboneDates.map((d) => {
    const close = nearestPriceOnOrBefore(rawBench, d) ?? benchBase;
    return { d, v: Math.round((close / benchBase) * 1000) / 10 };
  });

  const marketMedianPe = median(cleanFilter(allStocks, (s) => s.trailing_pe, 0.5, 200));
  const marketMedianRoe = median(cleanFilter(allStocks, (s) => s.roe_pct, -80, 150));
  const marketMedianGrowth = median(cleanFilter(allStocks, (s) => s.revenue_growth_yoy_pct, -80, 250));
  const marketMedianMargin = median(cleanFilter(allStocks, (s) => s.profit_margin_pct, -80, 95));
  const marketStageValid = allStocks.filter((s) => s.weinstein_stage_number !== null);
  const marketAdvPct =
    marketStageValid.length > 0
      ? Math.round(
          (marketStageValid.filter((s) => s.weinstein_stage_number === 2).length /
            marketStageValid.length) *
            100
        )
      : 0;

  const baseline: MarketBaseline = {
    asOfDate: index.nifty_last_date || "",
    totalStocks: allStocks.length,
    totalSectors: new Set(allStocks.map((s) => resolvedSector(s))).size,
    totalMarketCapCr: Math.round(totalMarketCapCr),
    medianPe: marketMedianPe,
    medianRoe: marketMedianRoe,
    medianRevGrowth: marketMedianGrowth,
    medianMargin: marketMedianMargin,
    advancingPct: marketAdvPct,
    benchSeries,
    benchRet1y: calcPeriodReturn(benchSeries, 1),
    benchRet3y: calcPeriodReturn(benchSeries, 3),
    benchRet5y: calcPeriodReturn(benchSeries, 5),
  };

  // Three Indias index anatomy with real 5Y performance curves & top 5 holdings
  const nifty50 = allStocks.filter((s) => s.universe === "NIFTY50");
  const niftyNext50 = allStocks.filter((s) => s.universe === "NIFTYNEXT50");
  const indices: IndexAnatomy[] = [
    buildIndexAnatomy(
      "NIFTY50",
      "Nifty 50",
      "India's 50 largest corporate titans",
      nifty50,
      backboneDates
    ),
    buildIndexAnatomy(
      "NIFTYNEXT50",
      "Nifty Next 50",
      "The next 50 challengers stepping up",
      niftyNext50,
      backboneDates
    ),
    buildIndexAnatomy(
      "NIFTY500",
      "Nifty 500",
      "The full broad Indian equity market",
      allStocks,
      backboneDates,
      benchSeries
    ),
  ];

  // Group all stocks by NSE industry
  const grouped = new Map<string, IndexStockSummary[]>();
  for (const s of allStocks) {
    const key = resolvedSector(s);
    const arr = grouped.get(key);
    if (arr) arr.push(s);
    else grouped.set(key, [s]);
  }

  const sectors: SectorDossier[] = [];

  for (const [name, items] of grouped.entries()) {
    const sortedByMcap = [...items].sort((a, b) => (b.market_cap_cr ?? 0) - (a.market_cap_cr ?? 0));
    const sectorMcap =
      sortedByMcap.reduce((acc, s) => acc + (s.market_cap_cr && s.market_cap_cr > 0 ? s.market_cap_cr : 0), 0) ||
      1;
    const mcapWeightPct = Math.round((sectorMcap / totalMarketCapCr) * 1000) / 10;
    const top3Mcap = sortedByMcap
      .slice(0, 3)
      .reduce((acc, s) => acc + (s.market_cap_cr && s.market_cap_cr > 0 ? s.market_cap_cr : 0), 0);
    const top3SharePct = Math.round((top3Mcap / sectorMcap) * 1000) / 10;

    // Stage breadth counts
    let stage1 = 0;
    let stage2 = 0;
    let stage3 = 0;
    let stage4 = 0;
    for (const s of items) {
      if (s.weinstein_stage_number === 1) stage1++;
      else if (s.weinstein_stage_number === 2) stage2++;
      else if (s.weinstein_stage_number === 3) stage3++;
      else if (s.weinstein_stage_number === 4) stage4++;
    }
    const stageTotal = Math.max(1, stage1 + stage2 + stage3 + stage4);
    const advancingPct = Math.round((stage2 / stageTotal) * 100);
    const decliningPct = Math.round((stage4 / stageTotal) * 100);

    const medianPe = median(cleanFilter(items, (s) => s.trailing_pe, 0.5, 200));
    const medianPb = median(cleanFilter(items, (s) => s.price_to_book, 0.1, 60));
    const medianRoe = median(cleanFilter(items, (s) => s.roe_pct, -80, 150));
    const medianRevGrowth = median(cleanFilter(items, (s) => s.revenue_growth_yoy_pct, -80, 250));
    const medianMargin = median(cleanFilter(items, (s) => s.profit_margin_pct, -80, 95));
    const medianRs6m = median(cleanFilter(items, (s) => s.rs_6m_vs_nifty_pct, -100, 300));
    const medianFrom52w = median(cleanFilter(items, (s) => s.pct_from_52w_high, -95, 5));
    const medianDivYield = median(cleanFilter(items, (s) => s.dividend_yield_pct, 0, 25));

    // True historical market-cap-weighted 5-year sector index (top 25 constituents, split-adjusted)
    const sectorSeries = buildWeightedSeries(sortedByMcap, backboneDates, 25);

    const toCard = (s: IndexStockSummary): SectorCompanyCard => ({
      symbol: s.symbol,
      shortName: stripCompanySuffix(s.company_name),
      companyName: s.company_name,
      price: s.current_price,
      mcapCr: Math.round(s.market_cap_cr ?? 0),
      sectorSharePct: Math.round(((Math.max(0, s.market_cap_cr ?? 0) / sectorMcap) * 1000)) / 10,
      pe: s.trailing_pe,
      roe: s.roe_pct,
      revGrowth: s.revenue_growth_yoy_pct,
      margin: s.profit_margin_pct,
      rs6m: s.rs_6m_vs_nifty_pct,
      from52w: s.pct_from_52w_high,
      stage: s.weinstein_stage_number,
    });

    const leaders = sortedByMcap.slice(0, 6).map(toCard);
    const topMomentum = [...items]
      .filter((s) => s.rs_6m_vs_nifty_pct !== null)
      .sort((a, b) => (b.rs_6m_vs_nifty_pct ?? -999) - (a.rs_6m_vs_nifty_pct ?? -999))
      .slice(0, 3)
      .map(toCard);

    const deepestPullbacks = [...items]
      .filter((s) => s.pct_from_52w_high !== null)
      .sort((a, b) => (a.pct_from_52w_high ?? 0) - (b.pct_from_52w_high ?? 0))
      .slice(0, 3)
      .map(toCard);

    const mood = classifyMood(advancingPct, decliningPct, medianRs6m, medianFrom52w);

    sectors.push({
      name,
      shortName: shortSectorLabel(name),
      slug: sectorSlug(name),
      count: items.length,
      totalMarketCapCr: Math.round(sectorMcap),
      mcapWeightPct,
      top3SharePct,
      moodBucket: mood.bucket,
      moodLabel: mood.label,
      headline: buildSectorHeadline(
        name,
        mcapWeightPct,
        medianPe,
        marketMedianPe,
        advancingPct,
        medianRevGrowth,
        top3SharePct
      ),
      medianPe,
      medianPb,
      medianRoe,
      medianRevGrowth,
      medianMargin,
      medianRs6m,
      medianFrom52w,
      medianDivYield,
      stage1,
      stage2,
      stage3,
      stage4,
      advancingPct,
      decliningPct,
      ret1y: calcPeriodReturn(sectorSeries, 1),
      ret3y: calcPeriodReturn(sectorSeries, 3),
      ret5y: calcPeriodReturn(sectorSeries, 5),
      series: sectorSeries,
      leaders,
      topMomentum,
      deepestPullbacks,
    });
  }

  sectors.sort((a, b) => b.totalMarketCapCr - a.totalMarketCapCr);

  const payload: SectorsPagePayload = {
    baseline,
    indices,
    sectors,
  };
  cachedPayload = { key: cacheKey, value: payload };
  return payload;
}
