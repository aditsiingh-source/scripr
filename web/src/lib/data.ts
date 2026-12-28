import fs from "node:fs";
import path from "node:path";
import type { IndexStockSummary, NiftyIndexPayload, StockDetail } from "./types";

interface CacheEntry<T> {
  mtimeMs: number;
  value: T;
}

const indexCache: { entry: CacheEntry<NiftyIndexPayload> | null } = { entry: null };
const stockCache = new Map<string, CacheEntry<StockDetail>>();
const benchmarkCache: { entry: CacheEntry<{ date: string; close: number }[]> | null } = {
  entry: null,
};
let cachedDataDir: string | null = null;

function resolveDataDir(): string {
  if (cachedDataDir) return cachedDataDir;
  const parentData = path.resolve(process.cwd(), "..", "data");
  if (fs.existsSync(path.join(parentData, "nifty50_index.json"))) {
    cachedDataDir = parentData;
    return parentData;
  }
  cachedDataDir = path.resolve(process.cwd(), "data");
  return cachedDataDir;
}

export function getNiftyIndex(): NiftyIndexPayload {
  const filePath = path.join(resolveDataDir(), "nifty50_index.json");
  const stat = fs.statSync(filePath);
  if (indexCache.entry && indexCache.entry.mtimeMs === stat.mtimeMs) {
    return indexCache.entry.value;
  }
  const raw = fs.readFileSync(filePath, "utf-8");
  const parsed = JSON.parse(raw) as NiftyIndexPayload;
  indexCache.entry = { mtimeMs: stat.mtimeMs, value: parsed };
  return parsed;
}

export function getAllSymbols(): string[] {
  return getNiftyIndex().stocks.map((s) => s.symbol);
}

export const VALID_SYMBOL_RE = /^[A-Z0-9&-]{1,24}$/;

export function getNifty500Benchmark(): { date: string; close: number }[] {
  const filePath = path.join(resolveDataDir(), "nifty500_benchmark.json");
  let stat: fs.Stats;
  try {
    stat = fs.statSync(filePath);
  } catch {
    return [];
  }
  if (benchmarkCache.entry && benchmarkCache.entry.mtimeMs === stat.mtimeMs) {
    return benchmarkCache.entry.value;
  }
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw) as { bars?: { date: string; close: number }[] };
    const bars = Array.isArray(parsed.bars)
      ? parsed.bars.filter(
          (b) => typeof b?.date === "string" && typeof b?.close === "number" && Number.isFinite(b.close) && b.close > 0
        )
      : [];
    benchmarkCache.entry = { mtimeMs: stat.mtimeMs, value: bars };
    return bars;
  } catch {
    return [];
  }
}

export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function getStockDetail(symbol: string): StockDetail | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(symbol);
  } catch {
    return null;
  }
  const clean = decoded.toUpperCase().trim();
  if (!VALID_SYMBOL_RE.test(clean)) {
    return null;
  }
  const baseDir = path.resolve(resolveDataDir(), "nifty50");
  const filePath = path.resolve(baseDir, `${clean}.json`);
  if (!filePath.startsWith(baseDir + path.sep)) {
    return null;
  }
  let stat: fs.Stats;
  try {
    stat = fs.statSync(filePath);
  } catch {
    stockCache.delete(clean);
    return null;
  }
  const hit = stockCache.get(clean);
  if (hit && hit.mtimeMs === stat.mtimeMs) {
    return hit.value;
  }
  const raw = fs.readFileSync(filePath, "utf-8");
  const parsed = JSON.parse(raw) as StockDetail;
  stockCache.set(clean, { mtimeMs: stat.mtimeMs, value: parsed });
  return parsed;
}

export interface PeerAverages {
  sector: string;
  peerCount: number;
  avgPe: number | null;
  avgPb: number | null;
  avgRoe: number | null;
}

function cleanAvg(values: (number | null | undefined)[], maxCap: number): number | null {
  const valid = values.filter(
    (v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0 && v <= maxCap
  );
  if (!valid.length) return null;
  const sum = valid.reduce((a, b) => a + b, 0);
  return Math.round((sum / valid.length) * 10) / 10;
}

export function getPeers(symbol: string, nseIndustry: string, limit = 5): IndexStockSummary[] {
  const clean = symbol.toUpperCase().trim();
  return getNiftyIndex()
    .stocks.filter((s) => s.symbol !== clean && s.nse_industry === nseIndustry)
    .slice(0, limit);
}

export function getPeerAverages(symbol: string, nseIndustry: string): PeerAverages {
  const clean = symbol.toUpperCase().trim();
  const sectorPeers = getNiftyIndex().stocks.filter(
    (s) => s.symbol !== clean && s.nse_industry === nseIndustry
  );
  return {
    sector: nseIndustry,
    peerCount: sectorPeers.length,
    avgPe: cleanAvg(sectorPeers.map((p) => p.trailing_pe), 200),
    avgPb: cleanAvg(sectorPeers.map((p) => p.price_to_book), 50),
    avgRoe: cleanAvg(sectorPeers.map((p) => p.roe_pct), 150),
  };
}
