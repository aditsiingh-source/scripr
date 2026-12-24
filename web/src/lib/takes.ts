"use client";

import { useCallback, useEffect, useState } from "react";
import type { StudyLens } from "./story";

export interface StockTake {
  businessTake: string | null;
  momentumTake: string | null;
  priceTake: string | null;
  lens: StudyLens | null;
  note: string;
  updatedAt: string;
}

export type TakesMap = Record<string, StockTake>;

const TAKES_KEY = "stock_atlas_takes_v1";
const HANDLE_KEY = "stock_atlas_handle_v1";
const RECENT_KEY = "stock_atlas_recent_v1";

function normalizeLens(raw: unknown): StudyLens | null {
  if (raw === "studying" || raw === "watching" || raw === "passing") {
    return raw;
  }
  // Auto-migrate legacy advisory verdict labels into SEBI-safe StudyLens values
  if (raw === "bullish") return "studying";
  if (raw === "watchlist") return "watching";
  if (raw === "avoid") return "passing";
  return null;
}

function emptyTake(): StockTake {
  return {
    businessTake: null,
    momentumTake: null,
    priceTake: null,
    lens: null,
    note: "",
    updatedAt: "",
  };
}

function sanitizeEntry(raw: unknown): StockTake {
  if (!raw || typeof raw !== "object") return emptyTake();
  const obj = raw as Record<string, unknown>;
  const lens = normalizeLens(obj.lens ?? obj.verdict);
  return {
    businessTake: typeof obj.businessTake === "string" ? obj.businessTake : null,
    momentumTake: typeof obj.momentumTake === "string" ? obj.momentumTake : null,
    priceTake: typeof obj.priceTake === "string" ? obj.priceTake : null,
    lens,
    note: typeof obj.note === "string" ? obj.note : "",
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : "",
  };
}

export function readStockTakes(): TakesMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(TAKES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const out: TakesMap = {};
    let migrated = false;
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      const sym = key.toUpperCase().trim();
      if (!sym) continue;
      if (val && typeof val === "object" && "verdict" in val && !("lens" in val)) {
        migrated = true;
      }
      out[sym] = sanitizeEntry(val);
    }
    if (migrated) {
      writeStockTakes(out);
    }
    return out;
  } catch {
    return {};
  }
}

function writeStockTakes(map: TakesMap): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TAKES_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function readTakeHandle(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(HANDLE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function readRecentTakes(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr)
      ? arr.filter((x): x is string => typeof x === "string").slice(0, 12)
      : [];
  } catch {
    return [];
  }
}

export function recordTakeVisit(symbol: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const sym = symbol.toUpperCase().trim();
    if (!sym) return readRecentTakes();
    const prev = readRecentTakes().filter((s) => s !== sym);
    const next = [sym, ...prev].slice(0, 12);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

export function useStockTakes() {
  const [takes, setTakes] = useState<TakesMap>({});
  const [recent, setRecent] = useState<string[]>([]);
  const [handle, setHandleState] = useState<string>("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setTakes(readStockTakes());
    setRecent(readRecentTakes());
    setHandleState(readTakeHandle());
    setHydrated(true);
  }, []);

  const setHandle = useCallback((nextHandle: string) => {
    const cleaned = nextHandle.replace(/^@+/, "").trim().slice(0, 32);
    setHandleState(cleaned);
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(HANDLE_KEY, cleaned);
    } catch {
      // ignore storage errors
    }
  }, []);

  const updateTake = useCallback((symbol: string, patch: Partial<StockTake>) => {
    const sym = symbol.toUpperCase().trim();
    if (!sym) return;
    setTakes((prev) => {
      const existing = prev[sym] ?? emptyTake();
      const next: TakesMap = {
        ...prev,
        [sym]: {
          ...existing,
          ...patch,
          updatedAt: new Date().toISOString(),
        },
      };
      writeStockTakes(next);
      return next;
    });
  }, []);

  const recordVisit = useCallback((symbol: string) => {
    const next = recordTakeVisit(symbol);
    setRecent(next);
  }, []);

  return {
    takes,
    recent,
    handle,
    hydrated,
    setHandle,
    updateTake,
    recordVisit,
  };
}
