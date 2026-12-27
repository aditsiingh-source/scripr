import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
        404
      </p>
      <h1 className="mt-2 font-display text-2xl font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
        Stock or page not found
      </h1>
      <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
        We cover all 500 Nifty 500 companies. Try searching by name or NSE ticker.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Link
          href="/search"
          className="pressable rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-contrast)] hover:opacity-90"
        >
          Search Nifty 500
        </Link>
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
