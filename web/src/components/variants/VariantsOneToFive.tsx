"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, Search } from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { Sparkline } from "@/components/Sparkline";
import { fmtCroreCompact, fmtPrice } from "@/lib/format";
import { getSectorArt, shortCompanyName } from "@/lib/story";
import {
  VariantDirectory,
  VariantSearch,
  pct6m,
  zoneDot,
  type VariantProps,
} from "./VariantShared";

/* ─── 01 · LEICA COVER (Full-Bleed Magazine Cover + Bottom Thumb Deck) ─── */
export function VariantLeicaCover({ payload, extras, featured, morePicks, mobileFrame }: VariantProps) {
  return (
    <div className="w-full">
      <section className={`obsidian-spotlight relative overflow-hidden min-h-[600px] ${mobileFrame ? "min-h-[640px]" : "sm:min-h-[82svh]"} flex flex-col justify-end px-4 sm:px-10 pb-10 sm:pb-14 pt-16`}>
        {/* Full-bleed right-shifted Thinker silhouette */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/art/the-thinker.jpg"
          alt="The Thinker statue"
          className={`thinker-art pointer-events-none absolute top-0 right-0 h-[85%] ${mobileFrame ? "w-full opacity-75 object-center" : "w-full sm:w-[70%] opacity-90 object-right"} object-cover select-none`}
          style={{
            maskImage: "radial-gradient(ellipse 70% 80% at 62% 40%, #000 32%, transparent 82%)",
            WebkitMaskImage: "radial-gradient(ellipse 70% 80% at 62% 40%, #000 32%, transparent 82%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: "linear-gradient(180deg, rgba(9,9,10,0.2) 0%, rgba(9,9,10,0.45) 45%, #09090A 95%)" }}
        />

        <div className="relative z-10 mx-auto w-full max-w-[1120px] space-y-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[var(--text-muted)]">
            ISSUE 50 · NIFTY READING ROOM
          </p>
          <h1 className={`font-display hero-tight font-semibold tracking-[-0.055em] leading-[0.92] ${mobileFrame ? "text-[42px]" : "text-[40px] sm:text-[78px] lg:text-[98px]"}`}>
            <span className="hero-chrome-primary block">think slowly.</span>
            <span className="hero-chrome-secondary block">read clearly.</span>
          </h1>
          <p className="max-w-[40ch] text-[13.5px] sm:text-[16px] leading-[1.55] text-[var(--text-secondary)]">
            A screen that helps you actually understand a stock &mdash; without throwing numbers at you.
          </p>

          <div className={`flex ${mobileFrame ? "flex-col" : "flex-col sm:flex-row"} gap-2.5 max-w-[600px] pt-2`}>
            <VariantSearch stocks={payload.stocks} className="flex-1" />
            <Link
              href="/stock/HDFCBANK"
              className="pressable inline-flex items-center justify-center gap-2 rounded-[12px] bg-[var(--accent)] px-5 py-3 text-[13.5px] font-semibold text-[var(--accent-contrast)] whitespace-nowrap"
            >
              <span>Start with HDFC Bank</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1120px] px-4 sm:px-10 py-14 space-y-12">
        <div className={`grid gap-px bg-white/10 border border-white/10 ${mobileFrame ? "grid-cols-1" : "grid-cols-1 md:grid-cols-3"}`}>
          {featured.map((s, idx) => {
            const ex = extras[s.symbol];
            const ret = pct6m(ex?.sparkline ?? []);
            return (
              <Link
                key={s.symbol}
                href={`/stock/${s.symbol}`}
                className="group bg-[#09090A] p-6 flex flex-col justify-between gap-8 hover:bg-[#111113] transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">0{idx + 1}</span>
                  <CompanyLogo symbol={s.symbol} companyName={s.company_name} size="sm" />
                </div>
                <div className="space-y-2">
                  <h2 className="font-display text-[22px] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
                    {shortCompanyName(s.company_name)}
                  </h2>
                  <p className="font-reader italic text-[14px] text-[var(--text-secondary)] line-clamp-2">
                    {ex?.hook}
                  </p>
                </div>
                <div className="flex items-end justify-between border-t border-white/8 pt-4">
                  <div>
                    <div className="font-mono text-[15px] font-semibold tabular-nums">{fmtPrice(s.current_price)}</div>
                    {ret !== null && (
                      <div className="font-mono text-[10px]" style={{ color: ret >= 0 ? "var(--signal-bull)" : "var(--signal-bear)" }}>
                        {ret >= 0 ? "+" : ""}{ret.toFixed(1)}% · 6m
                      </div>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] group-hover:text-white">
                    Read Data <ArrowUpRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)] self-center pr-2 whitespace-nowrap">
            some more to read
          </span>
          {morePicks.map((s) => (
            <Link
              key={s.symbol}
              href={`/stock/${s.symbol}`}
              className="obsidian-plate pressable shrink-0 inline-flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[12px] text-[var(--text-primary)]"
            >
              <CompanyLogo symbol={s.symbol} companyName={s.company_name} size="sm" />
              <span className="whitespace-nowrap">{shortCompanyName(s.company_name)}</span>
            </Link>
          ))}
        </div>

        <VariantDirectory payload={payload} extras={extras} mobileFrame={mobileFrame} />
      </div>
    </div>
  );
}

/* ─── 02 · SWISS INDEX (Brutalist 1px Hairline Architecture, Zero Rounded Corners) ─── */
export function VariantSwissIndex({ payload, extras, featured, stats, mobileFrame }: VariantProps) {
  return (
    <div className="w-full border-t border-white/12">
      {/* Sharp grid masthead */}
      <div className={`grid border-b border-white/12 ${mobileFrame ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-12"}`}>
        <div className={`p-6 sm:p-10 space-y-6 ${mobileFrame ? "" : "lg:col-span-8 lg:border-r lg:border-white/12"}`}>
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[var(--text-muted)]">
            StoicStock / INDEX ARCHIVE
          </p>
          <h1 className={`font-display hero-tight font-semibold tracking-[-0.055em] leading-[0.9] ${mobileFrame ? "text-[40px]" : "text-[40px] sm:text-[72px] lg:text-[90px]"}`}>
            <span className="block text-[var(--text-primary)]">numbers are free.</span>
            <span className="block text-[var(--text-muted)]">understanding isn&rsquo;t.</span>
          </h1>
          <p className="max-w-[44ch] text-[14px] text-[var(--text-secondary)] leading-relaxed">
            A screen that helps you actually understand a stock &mdash; without throwing numbers at you.
          </p>
          <div className={`flex ${mobileFrame ? "flex-col" : "flex-col sm:flex-row"} gap-2.5 max-w-[540px]`}>
            <VariantSearch stocks={payload.stocks} sharp className="flex-1" />
            <Link
              href="/stock/HDFCBANK"
              className="pressable inline-flex items-center justify-center gap-2 bg-[var(--accent)] px-5 py-3 text-[13px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-contrast)] whitespace-nowrap"
            >
              HDFCBANK <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className={`flex flex-col justify-between bg-[#0E0E10] ${mobileFrame ? "border-t border-white/12 p-6" : "lg:col-span-4 p-8"}`}>
          <div className="flex items-start justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--text-muted)]">
              CONSTITUENTS
            </span>
            <span className="font-display text-[56px] font-semibold leading-none tracking-[-0.06em] text-white/15">
              50
            </span>
          </div>
          <div className="grid grid-cols-2 gap-px bg-white/10 border border-white/10 mt-6">
            {[
              { l: "Stage 2 · Up", v: stats.stage2, c: "var(--signal-bull)" },
              { l: "Stage 1 · Base", v: stats.stage1, c: "var(--signal-info)" },
              { l: "Stage 3 · Top", v: stats.stage3, c: "var(--signal-warn)" },
              { l: "Stage 4 · Down", v: stats.stage4, c: "var(--signal-bear)" },
            ].map((item) => (
              <div key={item.l} className="bg-[#09090A] p-3.5">
                <div className="font-mono text-[22px] font-semibold tabular-nums" style={{ color: item.c }}>
                  {item.v}
                </div>
                <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  {item.l}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Sharp 3-up featured row */}
      <div className={`grid border-b border-white/12 divide-y ${mobileFrame ? "grid-cols-1" : "grid-cols-1 md:grid-cols-3 md:divide-y-0 md:divide-x"} divide-white/12`}>
        {featured.map((s, idx) => {
          const ex = extras[s.symbol];
          return (
            <Link key={s.symbol} href={`/stock/${s.symbol}`} className="group p-6 flex flex-col justify-between gap-6 hover:bg-white/[0.02] transition-colors">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                <span>0{idx + 1} / {s.symbol}</span>
                <span>{fmtCroreCompact(s.market_cap_cr)}</span>
              </div>
              <div className="flex items-center gap-3">
                <CompanyLogo symbol={s.symbol} companyName={s.company_name} size="md" />
                <div className="min-w-0">
                  <div className="truncate font-display text-[20px] font-semibold tracking-[-0.03em]">
                    {shortCompanyName(s.company_name)}
                  </div>
                  <div className="truncate text-[12px] text-[var(--text-muted)]">{s.nse_industry}</div>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-white/10 pt-3">
                <span className="font-mono text-[14px] font-semibold tabular-nums">{fmtPrice(s.current_price)}</span>
                <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--text-secondary)] group-hover:text-white">
                  Read Data →
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="mx-auto max-w-[1200px] px-4 sm:px-8 py-12">
        <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--text-muted)]">
          Full Directory · Filter by Sector, Stage &amp; Phase
        </p>
        <VariantDirectory payload={payload} extras={extras} defaultOpen sharp mobileFrame={mobileFrame} />
      </div>
    </div>
  );
}

/* ─── 03 · SOVEREIGN SPLIT (Sticky Left Rail Thinker + Scrolling Right Dossiers) ─── */
export function VariantSovereignSplit({ payload, extras, featured, morePicks, mobileFrame }: VariantProps) {
  return (
    <div className={`mx-auto max-w-[1240px] px-4 sm:px-8 py-10 sm:py-16 grid gap-10 ${mobileFrame ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-12"}`}>
      {/* Left Sticky Anchor */}
      <aside className={`${mobileFrame ? "" : "lg:col-span-5 lg:sticky lg:top-24 lg:self-start"} space-y-5`}>
        <div className="obsidian-plate relative overflow-hidden rounded-[20px] aspect-[16/10]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/art/the-thinker.jpg"
            alt="The Thinker"
            className="h-full w-full object-cover object-center opacity-95"
          />
          <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, transparent 50%, #09090A 100%)" }} />
          <span className="absolute bottom-3 left-4 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-300">
            think slowly. read clearly.
          </span>
        </div>

        <h1 className={`font-display hero-tight font-semibold tracking-[-0.05em] leading-[0.94] ${mobileFrame ? "text-[34px]" : "text-[36px] sm:text-[50px]"}`}>
          <span className="hero-chrome-primary block">numbers are free.</span>
          <span className="hero-chrome-secondary block">understanding isn&rsquo;t.</span>
        </h1>
        <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
          A screen that helps you actually understand a stock &mdash; without throwing numbers at you.
        </p>
        <VariantSearch stocks={payload.stocks} />
        <Link
          href="/stock/HDFCBANK"
          className="pressable w-full inline-flex items-center justify-center gap-2 rounded-[12px] bg-[var(--accent)] px-5 py-3 text-[13.5px] font-semibold text-[var(--accent-contrast)]"
        >
          <span>Start with HDFC Bank</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </aside>

      {/* Right Scrolling Statue Showcase */}
      <main className={`${mobileFrame ? "" : "lg:col-span-7"} space-y-4`}>
        <div className="flex items-end justify-between pb-2 border-b border-white/10">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.03em]">start with any company.</h2>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">Read deeply. Decide calmly.</span>
        </div>

        {featured.map((s) => {
          const ex = extras[s.symbol];
          const art = getSectorArt(s.nse_industry);
          const ret = pct6m(ex?.sparkline ?? []);
          return (
            <Link
              key={s.symbol}
              href={`/stock/${s.symbol}`}
              className="obsidian-plate pressable group relative block overflow-hidden rounded-[18px] p-5 sm:p-7 hover:border-white/25"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={art}
                alt=""
                aria-hidden="true"
                className="thinker-art pointer-events-none absolute inset-y-0 right-0 h-full w-[60%] object-cover object-right opacity-45"
                style={{
                  maskImage: "radial-gradient(ellipse 72% 84% at 84% 48%, #000 22%, transparent 82%)",
                  WebkitMaskImage: "radial-gradient(ellipse 72% 84% at 84% 48%, #000 22%, transparent 82%)",
                }}
              />
              <div className="relative z-10 flex items-center gap-3">
                <CompanyLogo symbol={s.symbol} companyName={s.company_name} size="md" />
                <div>
                  <div className="font-mono text-[10px] text-[var(--text-muted)]">{s.symbol} · {s.nse_industry}</div>
                  <div className="font-display text-[22px] font-semibold tracking-[-0.03em]">{shortCompanyName(s.company_name)}</div>
                </div>
              </div>
              <p className="relative z-10 font-reader italic mt-3 text-[14.5px] text-[var(--text-secondary)] max-w-[38ch]">{ex?.hook}</p>
              <div className="relative z-10 mt-5 flex items-center justify-between border-t border-white/10 pt-3.5">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-[16px] font-semibold tabular-nums">{fmtPrice(s.current_price)}</span>
                  {ret !== null && (
                    <span className="font-mono text-[11px]" style={{ color: ret >= 0 ? "var(--signal-bull)" : "var(--signal-bear)" }}>
                      {ret >= 0 ? "+" : ""}{ret.toFixed(1)}% · 6m
                    </span>
                  )}
                </div>
                <span className="text-[11.5px] text-[var(--text-secondary)] group-hover:text-white inline-flex items-center gap-1">
                  Read Data <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          );
        })}

        <div className="pt-4 space-y-2.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--text-muted)]">some more to read</p>
          <div className="flex flex-wrap gap-2">
            {morePicks.map((s) => (
              <Link
                key={s.symbol}
                href={`/stock/${s.symbol}`}
                className="obsidian-plate pressable inline-flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-[12px]"
              >
                <CompanyLogo symbol={s.symbol} companyName={s.company_name} size="sm" />
                <span>{shortCompanyName(s.company_name)}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="pt-8">
          <VariantDirectory payload={payload} extras={extras} mobileFrame={mobileFrame} />
        </div>
      </main>
    </div>
  );
}

/* ─── 04 · AUCTION CATALOGUE (Sotheby's Fine Art Serif + Lot Numbers) ─── */
export function VariantAuctionCatalogue({ payload, extras, featured, mobileFrame }: VariantProps) {
  return (
    <div className="mx-auto max-w-[1040px] px-4 sm:px-8 py-14 sm:py-24 space-y-16">
      <header className="text-center space-y-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-[var(--text-muted)]">
          StoicStock · COLLECTION NO. 50
        </p>
        <h1 className={`font-reader font-normal italic tracking-[-0.02em] leading-[1.06] text-[var(--text-primary)] ${mobileFrame ? "text-[34px]" : "text-[36px] sm:text-[62px]"}`}>
          Fifty businesses,<br />examined without haste.
        </h1>
        <p className="mx-auto max-w-[42ch] text-[13.5px] sm:text-[15px] text-[var(--text-secondary)]">
          A screen that helps you actually understand a stock &mdash; without throwing numbers at you.
        </p>
        <div className="mx-auto max-w-[440px] pt-2">
          <VariantSearch stocks={payload.stocks} />
        </div>
      </header>

      <div className={`grid gap-6 ${mobileFrame ? "grid-cols-1" : "grid-cols-1 md:grid-cols-3"}`}>
        {featured.map((s, idx) => {
          const ex = extras[s.symbol];
          const art = getSectorArt(s.nse_industry);
          return (
            <Link
              key={s.symbol}
              href={`/stock/${s.symbol}`}
              className="group border border-white/12 bg-[#0C0C0E] p-4 flex flex-col gap-4 hover:border-white/28 transition-colors"
            >
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                <span>LOT 0{idx + 1}</span>
                <span>{s.symbol}</span>
              </div>
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#060607]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={art}
                  alt={shortCompanyName(s.company_name)}
                  className="h-full w-full object-cover object-right opacity-90 transition-transform duration-700 group-hover:scale-105"
                />
              </div>
              <div className="space-y-1.5 flex-1">
                <h2 className="font-reader text-[22px] text-[var(--text-primary)] leading-tight">
                  {shortCompanyName(s.company_name)}
                </h2>
                <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)] line-clamp-2">
                  {ex?.hook}
                </p>
              </div>
              <div className="flex items-center justify-between border-t border-white/10 pt-3 font-mono text-[12px]">
                <span className="tabular-nums text-[var(--text-primary)]">{fmtPrice(s.current_price)}</span>
                <span className="text-[var(--text-muted)] group-hover:text-white">Read Data →</span>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="border-t border-white/10 pt-14 text-center space-y-6">
        <p className="font-reader italic text-[18px] text-[var(--text-secondary)]">
          Read deeply. Decide calmly.
        </p>
        <VariantDirectory payload={payload} extras={extras} mobileFrame={mobileFrame} />
      </div>
    </div>
  );
}

/* ─── 05 · COMMAND DECK (Linear / Raycast Instant Spotlight-First) ─── */
export function VariantCommandDeck({ payload, extras, featured, stats, mobileFrame }: VariantProps) {
  return (
    <div className="obsidian-spotlight mx-auto max-w-[820px] px-4 sm:px-8 py-14 sm:py-24 space-y-10">
      <div className="text-center space-y-4">
        <h1 className={`font-display hero-tight font-semibold tracking-[-0.045em] leading-[1.0] ${mobileFrame ? "text-[30px]" : "text-[32px] sm:text-[52px]"}`}>
          <span className="hero-chrome-primary">Search any Nifty 50 company.</span>
        </h1>
        <p className="text-[13.5px] sm:text-[15.5px] text-[var(--text-secondary)]">
          A screen that helps you actually understand a stock &mdash; without throwing numbers at you.
        </p>
      </div>

      {/* Giant spotlight command bar with instant preview list */}
      <div className="obsidian-plate rounded-[18px] overflow-hidden shadow-[0_32px_90px_-24px_rgba(0,0,0,0.95)]">
        <div className="p-3 border-b border-white/8">
          <VariantSearch stocks={payload.stocks} placeholder="Search" />
        </div>
        <div className="divide-y divide-white/6">
          {featured.map((s) => {
            const ex = extras[s.symbol];
            const ret = pct6m(ex?.sparkline ?? []);
            return (
              <Link
                key={s.symbol}
                href={`/stock/${s.symbol}`}
                className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-white/[0.035] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <CompanyLogo symbol={s.symbol} companyName={s.company_name} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                        {shortCompanyName(s.company_name)}
                      </span>
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: zoneDot(ex?.valZone ?? null) }}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">
                      {s.symbol} · {ex?.priceTagLabel}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {ret !== null && (
                    <span className="hidden sm:inline font-mono text-[11px]" style={{ color: ret >= 0 ? "var(--signal-bull)" : "var(--signal-bear)" }}>
                      {ret >= 0 ? "+" : ""}{ret.toFixed(1)}%
                    </span>
                  )}
                  <span className="font-mono text-[13px] font-semibold tabular-nums">{fmtPrice(s.current_price)}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                </div>
              </Link>
            );
          })}
        </div>
        <div className="flex items-center justify-between bg-[#0E0E10] px-4 py-2.5 font-mono text-[10px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5"><Search className="h-3 w-3" /> {stats.stage2} uptrend · {stats.onSale} on sale</span>
          <span>⌘K anytime</span>
        </div>
      </div>

      <VariantDirectory payload={payload} extras={extras} mobileFrame={mobileFrame} />
    </div>
  );
}
