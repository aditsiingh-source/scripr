"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { X } from "lucide-react";
import {
  SaveRibbonIcon,
  requestSignUp,
  useAuth,
  useWatchlist,
} from "@/components/AddToListRibbon";
import { CompanyLogo } from "@/components/CompanyLogo";
import { fmtPrice } from "@/lib/format";
import { shortCompanyName } from "@/lib/story";
import { useScrollLock } from "@/lib/useScrollLock";
import type { IndexStockSummary } from "@/lib/types";

export function SavedPageClient({ stocks }: { stocks: IndexStockSummary[] }) {
  const { user } = useAuth();
  const { symbols, toggle } = useWatchlist();
  const [confirmRemove, setConfirmRemove] = useState<IndexStockSummary | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useScrollLock(Boolean(confirmRemove));

  useEffect(() => {
    if (!confirmRemove) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfirmRemove(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmRemove]);

  const savedStocks = useMemo(() => {
    const map = new Map<string, IndexStockSummary>();
    for (const s of stocks) map.set(s.symbol.toUpperCase(), s);
    return symbols
      .map((sym) => map.get(sym.toUpperCase()))
      .filter((s): s is IndexStockSummary => Boolean(s));
  }, [stocks, symbols]);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 pt-12 md:pt-24 pb-24 text-[var(--text-primary)]">
      <header className="mb-8 sm:mb-10 flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="flex items-center gap-3">
          <SaveRibbonIcon filled={savedStocks.length > 0} className="h-6 w-5" />
          <h1 className="font-display text-[32px] sm:text-[42px] font-semibold tracking-[-0.04em] leading-none">
            Saved
          </h1>
        </div>
        <Link
          href="/search"
          className="pressable rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-[12px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
        >
          Search stocks
        </Link>
      </header>

      {!user ? (
        <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-16 text-center">
          <SaveRibbonIcon className="mx-auto mb-4 h-10 w-8 opacity-40" />
          <p className="text-[14px] text-[var(--text-secondary)]">
            Sign up to create your personal saved list.
          </p>
          <button
            type="button"
            onClick={() => requestSignUp()}
            className="pressable mt-6 inline-flex items-center justify-center rounded-[4px] bg-[var(--accent)] px-5 py-2.5 text-[12.5px] font-medium text-[var(--accent-contrast)] hover:opacity-90 cursor-pointer"
          >
            Create free list
          </button>
        </div>
      ) : savedStocks.length === 0 ? (
        <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-16 text-center">
          <SaveRibbonIcon className="mx-auto mb-4 h-10 w-8 opacity-40" />
          <p className="text-[14px] text-[var(--text-secondary)]">
            No saved stocks yet.
          </p>
          <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">
            Open any stock page and tap <span className="font-medium text-[var(--text-primary)]">Save</span>, or tap the bookmark icon on any card in Search.
          </p>
          <Link
            href="/search"
            className="pressable mt-6 inline-flex items-center justify-center rounded-[4px] bg-[var(--accent)] px-5 py-2.5 text-[12.5px] font-medium text-[var(--accent-contrast)] hover:opacity-90"
          >
            Browse stocks
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
          {savedStocks.map((stock) => (
            <div
              key={stock.symbol}
              className="obsidian-plate group relative flex items-center justify-between gap-2.5 rounded-[4px] p-3 hover:border-[var(--border-strong)] transition-colors"
            >
              <Link
                href={`/stock/${stock.symbol}`}
                prefetch={false}
                className="flex min-w-0 flex-1 items-center gap-3"
              >
                <CompanyLogo
                  symbol={stock.symbol}
                  companyName={stock.company_name}
                  size="sm"
                  className="shrink-0"
                />
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium text-[var(--text-primary)] leading-tight">
                    {shortCompanyName(stock.company_name)}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-[var(--text-muted)] leading-none">
                    {stock.symbol}
                  </div>
                </div>
              </Link>
              <div className="flex shrink-0 items-center gap-2.5">
                <div className="text-right">
                  <div className="font-mono text-[12.5px] font-semibold tabular-nums text-[var(--text-primary)] leading-tight">
                    {fmtPrice(stock.current_price)}
                  </div>
                  <div className="mt-0.5 text-[9.5px] text-[var(--text-muted)] leading-none">
                    Last close
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmRemove(stock)}
                  aria-label={`Remove ${stock.symbol} from saved`}
                  title="Remove"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete confirmation modal rendered in body portal */}
      {mounted &&
        confirmRemove &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 touch-none overscroll-none"
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-stock-title"
          >
            <div
              onClick={() => setConfirmRemove(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-[4px] touch-none"
            />
            <div
              className="drawer-reveal relative z-10 w-full max-w-[340px] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-[0_24px_64px_-18px_rgba(0,0,0,0.75)] touch-auto"
            >
              <h2
                id="remove-stock-title"
                className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]"
              >
                Remove {shortCompanyName(confirmRemove.company_name)}?
              </h2>
              <p className="mt-1.5 text-[13px] text-[var(--text-secondary)]">
                This will remove <span className="font-mono text-[12px] text-[var(--text-primary)]">{confirmRemove.symbol}</span> from your saved list.
              </p>
              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmRemove(null)}
                  className="pressable h-9 rounded-xl border border-[var(--border-subtle)] bg-transparent px-4 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggle(confirmRemove.symbol);
                    setConfirmRemove(null);
                  }}
                  className="pressable h-9 rounded-xl bg-[var(--signal-bear)] px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
