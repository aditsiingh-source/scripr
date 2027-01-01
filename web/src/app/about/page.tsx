import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getNiftyIndex, safeJsonLd } from "@/lib/data";

export const metadata: Metadata = {
  title: "About",
  description:
    "scripr.in — Every Indian stock, explained simple. Learn what scripr.in is and our aim: calm, visual stock and sector analysis for all 500 Nifty 500 companies, free with no login.",
  keywords: [
    "scripr",
    "scripr.in",
    "every stock explained simple",
    "scripr.in fundamentals made easy",
    "Indian stock screener",
    "Nifty 500 stocks",
    "Nifty 50 fundamentals",
    "NSE stock analysis simplified",
    "Indian sector analysis",
    "rrainbbow consultancy",
  ],
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    type: "website",
    url: "https://scripr.in/about",
    siteName: "scripr.in",
    title: "About | scripr.in",
    description:
      "Fundamental analysis made for the clarity of your mind — plain-English stock & sector research across all 500 Nifty 500 Indian companies.",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "scripr.in — About",
      },
    ],
  },
};

const ABOUT_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  name: "About scripr.in",
  url: "https://scripr.in/about",
  description:
    "scripr.in is a free, open-access Indian stock and sector research platform operated by rrainbbow consultancy — every Nifty 500 company explained simple.",
  mainEntity: {
    "@type": "Organization",
    name: "scripr.in",
    legalName: "rrainbbow consultancy",
    url: "https://scripr.in",
    email: "scripr.in@gmail.com",
    sameAs: [
      "https://x.com/scripr_in",
      "https://instagram.com/scripr.in",
      "https://youtube.com/@Scripr",
    ],
  },
};

export default function AboutPage() {
  const idx = getNiftyIndex();
  const totalStocks = idx.stocks.length;

  return (
    <article className="mx-auto w-full max-w-3xl px-4 sm:px-6 pt-8 md:pt-24 pb-24 text-[var(--text-primary)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(ABOUT_JSON_LD) }}
      />

      {/* Top Back Link */}
      <div className="mb-8 flex items-center justify-between gap-4 text-[12px] text-[var(--text-muted)]">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to scripr.in
        </Link>
        <Link
          href="/sectors"
          className="hover:text-[var(--text-primary)] transition-colors"
        >
          Explore Sectors →
        </Link>
      </div>

      {/* Editorial Hero */}
      <header className="mb-12 border-b border-[var(--border-subtle)] pb-10">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
          <span>About scripr.in</span>
          <span aria-hidden="true">·</span>
          <a
            href="https://x.com/aditsrao"
            target="_blank"
            rel="noopener noreferrer"
            className="normal-case tracking-normal text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline decoration-[var(--border-strong)] underline-offset-4 transition-colors"
          >
            Made by @aditsrao
          </a>
        </div>
        <h1 className="mt-3 font-display text-[clamp(32px,6vw,52px)] font-semibold tracking-[-0.04em] leading-[1.03] text-[var(--text-primary)]">
          Fundamental analysis made for the clarity of your mind.
        </h1>
        <p className="mt-5 font-reader text-[17px] sm:text-[19px] leading-[1.68] text-[var(--text-secondary)]">
          <strong className="font-medium text-[var(--text-primary)]">scripr.in</strong> is a free,
          calm Indian stock and sector research platform covering all{" "}
          <strong className="font-medium text-[var(--text-primary)]">{totalStocks} companies</strong>{" "}
          in the Nifty 500 — designed so anyone can understand a real business in sixty quiet
          seconds, without drowning in terminal clutter.
        </p>
      </header>

      <div className="space-y-12">
        {/* Section 1: Why we built it */}
        <section className="space-y-4">
          <h2 className="font-display text-[22px] sm:text-[26px] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
            What scripr.in is
          </h2>
          <div className="space-y-4 font-reader text-[15.5px] sm:text-[16.5px] leading-[1.72] text-[var(--text-secondary)]">
            <p>
              Most financial websites in India are built for screens full of flashing ticks,
              80-column spreadsheets, popups, and login walls. If you just want to know{" "}
              <em className="text-[var(--text-primary)]">
                what a company actually does, where its money goes, who owns it, and whether it is
                cheap or pricey compared to its own history
              </em>
              , you end up opening six tabs and leaving more confused than when you started.
            </p>
            <p>
              scripr.in flips that experience. Every stock page reads like a crisp, visual story —
              and whenever you want raw proof, the full multi-year financial statements and CSV
              exports sit one click away in Deep Dive.
            </p>
          </div>
        </section>

        {/* Section 2: Our Aim */}
        <section className="space-y-5">
          <h2 className="font-display text-[22px] sm:text-[26px] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
            Our aim
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="studio-card rounded-[4px] p-5 space-y-2">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                01 · Access
              </p>
              <h3 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Zero friction, free to read
              </h3>
              <p className="text-[13px] leading-[1.6] text-[var(--text-secondary)]">
                No login walls, no ads, and no noisy popups. Open any Nifty 500 stock or sector
                instantly on desktop or mobile.
              </p>
            </div>

            <div className="studio-card rounded-[4px] p-5 space-y-2">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                02 · Honesty
              </p>
              <h3 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Explained simple, real filings
              </h3>
              <p className="text-[13px] leading-[1.6] text-[var(--text-secondary)]">
                Numbers come from public market data and filings. When a figure is genuinely missing
                in a filing, we write &ldquo;Data not provided&rdquo; — never guess.
              </p>
            </div>

            <div className="studio-card rounded-[4px] p-5 space-y-2">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                03 · Independence
              </p>
              <h3 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Clarity, never stock tips
              </h3>
              <p className="text-[13px] leading-[1.6] text-[var(--text-secondary)]">
                We never issue Buy, Sell, Hold, or Price Target calls. Our only job is to present
                clean facts so you can think clearly for yourself.
              </p>
            </div>
          </div>
        </section>

        {/* Section 3: What you can explore */}
        <section className="space-y-4">
          <h2 className="font-display text-[22px] sm:text-[26px] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
            What you can explore
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link
              href="/search"
              className="obsidian-plate pressable group flex items-start justify-between gap-3 rounded-[4px] p-5 hover:-translate-y-0.5 hover:border-[var(--border-strong)]"
            >
              <div>
                <h3 className="font-display text-[16px] font-semibold text-[var(--text-primary)]">
                  All {totalStocks} Nifty 500 Stocks
                </h3>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                  Search and filter by index, market cap, sector, and trend stage — with visual
                  story cards and 7-slide downloadable snapshots.
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors mt-0.5" />
            </Link>

            <Link
              href="/sectors"
              className="obsidian-plate pressable group flex items-start justify-between gap-3 rounded-[4px] p-5 hover:-translate-y-0.5 hover:border-[var(--border-strong)]"
            >
              <div>
                <h3 className="font-display text-[16px] font-semibold text-[var(--text-primary)]">
                  India, by Sector
                </h3>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                  Track every Indian sector&apos;s share of the market, rising vs falling breadth,
                  split-adjusted ₹100 performance curves, and Nifty 50 / 500 anatomy.
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors mt-0.5" />
            </Link>
          </div>
        </section>

        {/* Section 4: Data cadence & Transparency */}
        <section className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-3">
          <h2 className="font-display text-[18px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            Updates, ownership &amp; disclaimer
          </h2>
          <p className="text-[13.5px] leading-[1.68] text-[var(--text-secondary)]">
            Closing prices refresh automatically after NSE market close on weekdays, and full
            fundamentals and ratios refresh every Saturday. scripr.in is built and operated by{" "}
            <strong className="font-medium text-[var(--text-primary)]">rrainbbow consultancy</strong>{" "}
            strictly as an educational and personal study resource — it is{" "}
            <strong className="font-medium text-[var(--text-primary)]">
              not a SEBI-registered investment advisor or research analyst
            </strong>
            .
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-[12.5px] text-[var(--text-secondary)]">
            <a
              href="mailto:scripr.in@gmail.com"
              className="underline decoration-[var(--border-strong)] underline-offset-4 hover:text-[var(--text-primary)]"
            >
              scripr.in@gmail.com
            </a>
            <a
              href="https://x.com/scripr_in"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--text-primary)] transition-colors"
            >
              X (@scripr_in) ↗
            </a>
            <a
              href="https://instagram.com/scripr.in"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--text-primary)] transition-colors"
            >
              Instagram (@scripr.in) ↗
            </a>
            <a
              href="https://youtube.com/@Scripr"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--text-primary)] transition-colors"
            >
              YouTube (@Scripr) ↗
            </a>
          </div>
        </section>
      </div>
    </article>
  );
}
