"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[scripr] Route error boundary caught:", error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
        Something went wrong
      </p>
      <h1 className="mt-2 font-display text-2xl font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
        This page hit a snag
      </h1>
      <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
        No data was lost. Try reloading this view or head back to the directory.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="pressable rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-contrast)] hover:opacity-90 cursor-pointer"
        >
          Try again
        </button>
        <Link
          href="/"
          className="pressable rounded-full border border-[var(--border-strong)] px-5 py-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}
