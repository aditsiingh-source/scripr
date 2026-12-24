import fs from "node:fs";
import path from "node:path";
import type { IndexStockSummary, NiftyIndexPayload, StockDetail } from "./types";

function resolveDataDir(): string {
  const parentData = path.resolve(process.cwd(), "..", "data");
  if (fs.existsSync(path.join(parentData, "nifty50_index.json"))) {
    return parentData;
  }
  return path.resolve(process.cwd(), "data");
}

export function getNiftyIndex(): NiftyIndexPayload {
  const dataDir = resolveDataDir();
  const raw = fs.readFileSync(path.join(dataDir, "nifty50_index.json"), "utf-8");
  return JSON.parse(raw) as NiftyIndexPayload;
}

export function getAllSymbols(): string[] {
  return getNiftyIndex().stocks.map((s) => s.symbol);
}

export function getStockDetail(symbol: string): StockDetail | null {
  const clean = decodeURIComponent(symbol).toUpperCase().trim();
  const dataDir = resolveDataDir();
  const filePath = path.join(dataDir, "nifty50", `${clean}.json`);
  if (!fs.existsSync(filePath)) {
    return null;
  }
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw) as StockDetail;
}

export function getPeers(symbol: string, nseIndustry: string, limit = 5): IndexStockSummary[] {
  const clean = symbol.toUpperCase().trim();
  return getNiftyIndex()
    .stocks.filter((s) => s.symbol !== clean && s.nse_industry === nseIndustry)
    .slice(0, limit);
}
