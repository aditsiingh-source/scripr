"use client";

import { useEffect, useState } from "react";
import type { RatingCategory, RatingsMap, SavedNote, ThesisBucket } from "./types";

const STORAGE_KEY = "nifty50_simplifier_watchlist_v2";
const RECENT_KEY = "sutra_recent_stocks_v1";
const THEME_KEY = "nifty50_simplifier_theme";

export type WatchlistMap = Record<string, SavedNote>;

export function readRecent(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string").slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function recordRecentVisit(symbol: string): void {
  if (typeof window === "undefined") return;
  try {
    const sym = symbol.toUpperCase().trim();
    const prev = readRecent().filter((s) => s !== sym);
    const next = [sym, ...prev].slice(0, 8);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function readWatchlist(): WatchlistMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem("nifty50_simplifier_watchlist_v1");
    if (!raw) return {};
    return JSON.parse(raw) as WatchlistMap;
  } catch {
    return {};
  }
}

function writeWatchlist(map: WatchlistMap): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function useWatchlist() {
  const [watchlist, setWatchlist] = useState<WatchlistMap>({});
  const [recent, setRecent] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setWatchlist(readWatchlist());
    setRecent(readRecent());
    setHydrated(true);
  }, []);

  const updateEntry = (symbol: string, patch: Partial<SavedNote>) => {
    setWatchlist((prev) => {
      const existing: SavedNote = prev[symbol] ?? { bucket: null, note: "", ratings: {}, updatedAt: "" };
      const next: WatchlistMap = {
        ...prev,
        [symbol]: {
          ...existing,
          ...patch,
          updatedAt: new Date().toISOString(),
        },
      };
      writeWatchlist(next);
      return next;
    });
  };

  const setBucket = (symbol: string, bucket: ThesisBucket | null) => {
    updateEntry(symbol, { bucket });
  };

  const setNote = (symbol: string, note: string) => {
    updateEntry(symbol, { note });
  };

  const setRating = (symbol: string, category: RatingCategory, value: number) => {
    setWatchlist((prev) => {
      const existing: SavedNote = prev[symbol] ?? { bucket: null, note: "", ratings: {}, updatedAt: "" };
      const ratings: RatingsMap = { ...(existing.ratings ?? {}), [category]: value };
      const next: WatchlistMap = {
        ...prev,
        [symbol]: {
          ...existing,
          ratings,
          updatedAt: new Date().toISOString(),
        },
      };
      writeWatchlist(next);
      return next;
    });
  };

  const clearRatings = (symbol: string) => {
    updateEntry(symbol, { ratings: {} });
  };

  return { watchlist, recent, hydrated, setBucket, setNote, setRating, clearRatings };
}

export function useTheme() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const saved = window.localStorage.getItem(THEME_KEY);
    const initial = saved === "light" ? "light" : "dark";
    setTheme(initial);
    document.documentElement.setAttribute("data-theme", initial);
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      window.localStorage.setItem(THEME_KEY, next);
      document.documentElement.setAttribute("data-theme", next);
      return next;
    });
  };

  return { theme, toggleTheme };
}
