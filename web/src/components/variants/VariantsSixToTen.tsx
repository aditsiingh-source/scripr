"use client";

import Link from "next/link";
import { ArrowLeftRight, ArrowRight, BookOpen } from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { Sparkline } from "@/components/Sparkline";
import { fmtCroreCompact, fmtPrice } from "@/lib/format";
import { getSectorArt, shortCompanyName } from "@/lib/story";
import {
  VariantDirectory,
  VariantSearch,
  pct6m,
  stageDot,
  type VariantProps,
} from "./VariantShared";

/* ─── 06 · MONUMENTAL SCROLL (Alternating Monograph Diptychs) ─── */
export function VariantMonumentalScroll({ payload, extras, featured, mobileFrame }: VariantProps) {
  return (
    <div className="w-full">
      <section className="obsidian-spotlight px-4 sm:px-8 pt-14 pb-16 sm:pt-20 sm:pb-24 text-center">
        <div className="mx-auto max-w-[760px] space-y-5">
          <h1 className={`font-display hero-tight font-semibold tracking-[-0.055em] leading-[0.93] ${mobileFrame ? "text-[38px]" : "text-[40px] sm:text-[84px]"}`}>
            <span className="hero-chrome-primary block">numbers are free.</span>
            <span className="hero-chrome-secondary block">understanding isn&rsquo;t.</span>
          </h1>
          <p className="mx-auto max-w-[42ch] text-[14px] sm:text-[16.5px] text-[var(--text-secondary)]">
            A screen that helps you actually understand a stock &mdash; without throwing numbers at you.
          </p>
          <div className="mx-auto max-w-[440px] pt-2">
            <VariantSearch stocks={payload.stocks} />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1120px] px-4 sm:px-8 space-y-12 sm:space-y-20 pb-20">
        {featured.map((s, idx) => {
          const ex = extras[s.symbol];
          const art = getSectorArt(s.nse_industry);
          const flip = idx % 2 === 1 && !mobileFrame;
          return (
            <div
              key={s.symbol}
              className={`grid items-center gap-6 sm:gap-12 border-t border-white/10 pt-10 ${mobileFrame ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"}`}
            >
              <div className={`${flip ? "md:order-2" : ""} obsidian-plate relative overflow-hidden rounded-[20px] aspect-[16/10]`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={art} alt={shortCompanyName(s.company_name)} className="h-full w-full object-cover object-right opacity-90" />
              </div>

              <div className={`${flip ? "md:order-1" : ""} space-y-4`}>
                <div className="flex items-center gap-3">
                  <CompanyLogo symbol={s.symbol} companyName={s.company_name} size="sm" />
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                    0{idx + 1} · {s.symbol}
                  </span>
                </div>
                <h2 className={`font-display font-semibold tracking-[-0.04em] leading-[1.0] ${mobileFrame ? "text-[28px]" : "text-[32px] sm:text-[44px]"}`}>
                  {shortCompanyName(s.company_name)}
                </h2>
                <p className="font-reader italic text-[15px] sm:text-[18px] leading-[1.55] text-[var(--text-secondary)]">
                  {ex?.hook}
                </p>
                <div className="flex items-center gap-5 pt-2">
                  <span className="font-mono text-[18px] font-semibold tabular-nums">{fmtPrice(s.current_price)}</span>
                  <Link
                    href={`/stock/${s.symbol}`}
                    className="pressable inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-[12.5px] font-semibold text-[var(--accent-contrast)]"
                  >
                    Read Data <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}

        <div className="border-t border-white/10 pt-14 text-center space-y-6">
          <div className="mx-auto w-full max-w-[320px] sm:max-w-[480px] aspect-[16/9]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/art/the-thinker.jpg"
              alt="The Thinker"
              className="thinker-art h-full w-full object-cover opacity-95"
              style={{
                maskImage: "radial-gradient(ellipse 56% 68% at 50% 46%, #000 28%, transparent 78%)",
                WebkitMaskImage: "radial-gradient(ellipse 56% 68% at 50% 46%, #000 28%, transparent 78%)",
              }}
            />
          </div>
          <p className="text-[14px] text-[var(--text-secondary)]">Read deeply. Decide calmly.</p>
          <VariantDirectory payload={payload} extras={extras} mobileFrame={mobileFrame} />
        </div>
      </div>
    </div>
  );
}

/* ─── 07 · CINEMA POSTER (Giant Watermark Type + Tall 3:4 Statue Posters) ─── */
export function VariantCinemaPoster({ payload, extras, featured, morePicks, mobileFrame }: VariantProps) {
  return (
    <div className="w-full overflow-hidden">
      <section className="obsidian-spotlight relative px-4 sm:px-8 pt-14 pb-16 sm:pt-20 sm:pb-24 text-center">
        {/* Giant subtle watermark behind Thinker */}
        <div
          aria-hidden="true"
          className={`pointer-events-none select-none font-display font-bold tracking-[-0.06em] text-white/[0.03] leading-none absolute inset-x-0 top-1/2 -translate-y-1/2 whitespace-nowrap ${
            mobileFrame ? "text-[110px]" : "text-[120px] sm:text-[260px]"
          }`}
        >
          NIFTY 50
        </div>

        <div className="relative z-10 mx-auto max-w-[780px] flex flex-col items-center">
          <div className="w-full max-w-[300px] sm:max-w-[460px] aspect-[16/9]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/art/the-thinker.jpg"
              alt="The Thinker"
              className="thinker-art h-full w-full object-cover opacity-95"
              style={{
                maskImage: "radial-gradient(ellipse 58% 68% at 50% 46%, #000 28%, transparent 78%)",
                WebkitMaskImage: "radial-gradient(ellipse 58% 68% at 50% 46%, #000 28%, transparent 78%)",
              }}
            />
          </div>
          <h1 className={`font-display hero-tight -mt-5 font-semibold tracking-[-0.055em] leading-[0.94] ${mobileFrame ? "text-[34px]" : "text-[36px] sm:text-[66px]"}`}>
            <span className="hero-chrome-primary">numbers are free.</span>{" "}
            <span className="hero-chrome-secondary">understanding isn&rsquo;t.</span>
          </h1>
          <div className="mt-6 w-full max-w-[460px]">
            <VariantSearch stocks={payload.stocks} />
          </div>
        </div>
      </section>

      {/* Tall 3:4 Cinema Statue Posters */}
      <section className="mx-auto max-w-[1120px] px-4 sm:px-8 pb-16 space-y-10">
        <div className={`grid gap-4 ${mobileFrame ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-3"}`}>
          {featured.map((s) => {
            const ex = extras[s.symbol];
            const art = getSectorArt(s.nse_industry);
            const ret = pct6m(ex?.sparkline ?? []);
            return (
              <Link
                key={s.symbol}
                href={`/stock/${s.symbol}`}
                className="obsidian-plate pressable group relative overflow-hidden rounded-[20px] aspect-[4/5] flex flex-col justify-between p-5"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={art}
                  alt={shortCompanyName(s.company_name)}
                  className="absolute inset-0 h-full w-full object-cover object-center opacity-75 transition-transform duration-700 group-hover:scale-105"
                />
                <div
                  className="absolute inset-0"
                  style={{ background: "linear-gradient(180deg, rgba(9,9,10,0.65) 0%, rgba(9,9,10,0.12) 45%, rgba(9,9,10,0.95) 100%)" }}
                />
                <div className="relative z-10 flex items-center justify-between">
                  <CompanyLogo symbol={s.symbol} companyName={s.company_name} size="sm" />
                  <span className="rounded-full bg-black/55 border border-white/15 px-2.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] backdrop-blur-md">
                    {s.symbol}
                  </span>
                </div>
                <div className="relative z-10 space-y-2">
                  <h2 className="font-display text-[24px] font-semibold tracking-[-0.03em] leading-tight">
                    {shortCompanyName(s.company_name)}
                  </h2>
                  <div className="flex items-center justify-between border-t border-white/14 pt-3">
                    <div>
                      <div className="font-mono text-[15px] font-semibold tabular-nums">{fmtPrice(s.current_price)}</div>
                      {ret !== null && (
                        <div className="font-mono text-[10px]" style={{ color: ret >= 0 ? "var(--signal-bull)" : "var(--signal-bear)" }}>
                          {ret >= 0 ? "+" : ""}{ret.toFixed(1)}% · 6m
                        </div>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white text-black px-3 py-1 text-[11px] font-semibold">
                      Read Data
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          <span className="self-center pr-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)] whitespace-nowrap">
            some more to read
          </span>
          {morePicks.map((s) => (
            <Link
              key={s.symbol}
              href={`/stock/${s.symbol}`}
              className="obsidian-plate pressable shrink-0 rounded-full px-3.5 py-1.5 text-[12px] whitespace-nowrap hover:border-white/25"
            >
              {shortCompanyName(s.company_name)}
            </Link>
          ))}
        </div>

        <VariantDirectory payload={payload} extras={extras} mobileFrame={mobileFrame} />
      </section>
    </div>
  );
}

/* ─── 08 · BENTO VAULT (Apple-Keynote 8-Tile Mosaic) ─── */
export function VariantBentoVault({ payload, extras, featured, stats, mobileFrame }: VariantProps) {
  const hdfc = featured[0];
  const hdfcArt = hdfc ? getSectorArt(hdfc.nse_industry) : "/art/statue-finance.jpg";
  return (
    <div className="mx-auto max-w-[1140px] px-4 sm:px-8 py-10 sm:py-16 space-y-8">
      <div className={`grid gap-3 ${mobileFrame ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-12"}`}>
        {/* Title Tile */}
        <div className={`obsidian-plate rounded-[20px] p-6 sm:p-8 flex flex-col justify-between ${mobileFrame ? "col-span-2" : "col-span-2 lg:col-span-7 min-h-[250px]"}`}>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--text-muted)]">
            StoicStock
          </p>
          <h1 className={`font-display hero-tight font-semibold tracking-[-0.055em] leading-[0.94] my-4 ${mobileFrame ? "text-[34px]" : "text-[38px] sm:text-[62px]"}`}>
            <span className="hero-chrome-primary block">numbers are free.</span>
            <span className="hero-chrome-secondary block">understanding isn&rsquo;t.</span>
          </h1>
          <p className="text-[13.5px] text-[var(--text-secondary)] max-w-[42ch]">
            A screen that helps you actually understand a stock &mdash; without throwing numbers at you.
          </p>
        </div>

        {/* Thinker Statue Tile */}
        <div className={`obsidian-plate relative overflow-hidden rounded-[20px] ${mobileFrame ? "col-span-2 aspect-[16/9]" : "col-span-2 lg:col-span-5 min-h-[250px]"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/art/the-thinker.jpg" alt="The Thinker" className="h-full w-full object-cover object-center" />
          <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, transparent 58%, rgba(9,9,10,0.88) 100%)" }} />
          <span className="absolute bottom-4 left-5 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-300">
            think slowly. read clearly.
          </span>
        </div>

        {/* Search Tile */}
        <div className={`obsidian-plate rounded-[18px] p-4 flex items-center ${mobileFrame ? "col-span-2" : "col-span-2 lg:col-span-6"}`}>
          <VariantSearch stocks={payload.stocks} className="w-full" />
        </div>

        {/* Market Mood Tile */}
        <div className={`obsidian-plate rounded-[18px] p-4 flex items-center justify-around ${mobileFrame ? "col-span-2" : "col-span-2 lg:col-span-6"}`}>
          <div className="text-center">
            <div className="font-mono text-[20px] font-semibold text-[var(--signal-bull)] tabular-nums">{stats.stage2}</div>
            <div className="font-mono text-[9.5px] uppercase text-[var(--text-muted)]">Uptrend</div>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <div className="text-center">
            <div className="font-mono text-[20px] font-semibold tabular-nums">{stats.onSale}</div>
            <div className="font-mono text-[9.5px] uppercase text-[var(--text-muted)]">On Sale</div>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <div className="text-center">
            <div className="font-mono text-[20px] font-semibold text-[var(--signal-info)] tabular-nums">{stats.nearHigh}</div>
            <div className="font-mono text-[9.5px] uppercase text-[var(--text-muted)]">Near 52W</div>
          </div>
        </div>

        {/* Flagship HDFC Tile */}
        {hdfc && (
          <Link
            href={`/stock/${hdfc.symbol}`}
            className={`obsidian-plate pressable group relative overflow-hidden rounded-[20px] p-6 flex flex-col justify-between min-h-[200px] hover:border-white/25 ${
              mobileFrame ? "col-span-2" : "col-span-2 lg:col-span-6"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={hdfcArt} alt="" aria-hidden="true" className="thinker-art absolute right-0 top-0 h-full w-[62%] object-cover object-right opacity-50" />
            <div className="relative z-10 flex items-center gap-3">
              <CompanyLogo symbol={hdfc.symbol} companyName={hdfc.company_name} size="md" />
              <div className="font-display text-[22px] font-semibold">{shortCompanyName(hdfc.company_name)}</div>
            </div>
            <div className="relative z-10 flex items-end justify-between">
              <span className="font-mono text-[18px] font-semibold tabular-nums">{fmtPrice(hdfc.current_price)}</span>
              <span className="inline-flex items-center gap-1 text-[12px] text-white/85">Read Data <ArrowRight className="h-3.5 w-3.5" /></span>
            </div>
          </Link>
        )}

        {/* Learn Tile */}
        <Link
          href="/learn"
          className={`obsidian-plate pressable rounded-[20px] p-5 flex flex-col justify-between min-h-[150px] hover:border-white/25 ${
            mobileFrame ? "col-span-1" : "col-span-1 lg:col-span-3"
          }`}
        >
          <BookOpen className="h-5 w-5 text-[var(--text-secondary)]" />
          <div>
            <div className="font-display text-[17px] font-semibold">Learn</div>
            <div className="text-[11.5px] text-[var(--text-muted)]">How to read data</div>
          </div>
        </Link>

        {/* Compare Tile */}
        <Link
          href="/compare"
          className={`obsidian-plate pressable rounded-[20px] p-5 flex flex-col justify-between min-h-[150px] hover:border-white/25 ${
            mobileFrame ? "col-span-1" : "col-span-1 lg:col-span-3"
          }`}
        >
          <ArrowLeftRight className="h-5 w-5 text-[var(--text-secondary)]" />
          <div>
            <div className="font-display text-[17px] font-semibold">Compare</div>
            <div className="text-[11.5px] text-[var(--text-muted)]">Side-by-side arena</div>
          </div>
        </Link>
      </div>

      <VariantDirectory payload={payload} extras={extras} mobileFrame={mobileFrame} />
    </div>
  );
}

/* ─── 09 · BROADSHEET (FT Weekend / Obsidian Newspaper Front Page) ─── */
export function VariantBroadsheet({ payload, extras, featured, morePicks, mobileFrame }: VariantProps) {
  const lead = featured[0];
  const briefs = [...featured.slice(1), ...morePicks.slice(0, 2)];
  return (
    <div className="mx-auto max-w-[1160px] px-4 sm:px-8 py-10 sm:py-14 space-y-8">
      {/* Classic Double-Rule Masthead */}
      <header className="text-center border-t border-b-2 border-white/20 py-4 space-y-1.5">
        <div className="font-reader text-[34px] sm:text-[52px] tracking-[0.04em] leading-none text-[var(--text-primary)]">
          StoicStock
        </div>
        <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-[var(--text-muted)]">
          Nifty 50 Edition · Read deeply. Decide calmly.
        </p>
      </header>

      <div className="max-w-[520px] mx-auto">
        <VariantSearch stocks={payload.stocks} sharp />
      </div>

      {/* Newspaper 2-Column Lead + Briefs */}
      <div className={`grid gap-8 border-t border-white/12 pt-8 ${mobileFrame ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-12"}`}>
        {lead && (
          <Link
            href={`/stock/${lead.symbol}`}
            className={`group space-y-4 ${mobileFrame ? "" : "lg:col-span-7 lg:pr-8 lg:border-r lg:border-white/12"}`}
          >
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--text-muted)]">
              Lead Reading · {lead.symbol}
            </span>
            <h2 className={`font-reader leading-[1.05] text-[var(--text-primary)] ${mobileFrame ? "text-[32px]" : "text-[34px] sm:text-[48px]"}`}>
              {shortCompanyName(lead.company_name)}
            </h2>
            <p className="font-reader italic text-[16px] sm:text-[19px] leading-relaxed text-[var(--text-secondary)]">
              {extras[lead.symbol]?.hook}
            </p>
            <div className="relative overflow-hidden aspect-[16/9] bg-[#0B0B0D] border border-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getSectorArt(lead.nse_industry)}
                alt={shortCompanyName(lead.company_name)}
                className="h-full w-full object-cover object-right opacity-90 transition-transform duration-700 group-hover:scale-105"
              />
            </div>
            <div className="flex items-center justify-between border-t border-white/10 pt-3 font-mono text-[12px]">
              <span className="tabular-nums">{fmtPrice(lead.current_price)} · {fmtCroreCompact(lead.market_cap_cr)}</span>
              <span className="text-[var(--text-secondary)] group-hover:text-white">Read Data →</span>
            </div>
          </Link>
        )}

        <div className={`${mobileFrame ? "" : "lg:col-span-5"} divide-y divide-white/10`}>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--text-muted)] pb-3">
            some more to read
          </p>
          {briefs.map((s) => (
            <Link key={s.symbol} href={`/stock/${s.symbol}`} className="group flex items-center justify-between gap-4 py-4 hover:bg-white/[0.02] transition-colors">
              <div className="min-w-0">
                <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--text-muted)]">{s.symbol}</div>
                <div className="font-reader text-[20px] text-[var(--text-primary)] truncate group-hover:underline">
                  {shortCompanyName(s.company_name)}
                </div>
                <div className="text-[12px] text-[var(--text-secondary)] truncate">{s.nse_industry}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono text-[13px] font-semibold tabular-nums">{fmtPrice(s.current_price)}</div>
                <span className="font-mono text-[10px] text-[var(--text-muted)]">Read Data →</span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <div className="border-t border-white/12 pt-10">
        <VariantDirectory payload={payload} extras={extras} sharp mobileFrame={mobileFrame} />
      </div>
    </div>
  );
}

/* ─── 10 · CALM TERMINAL (Private-Bank Portal + Always-Open 3-Way Directory) ─── */
export function VariantCalmTerminal({ payload, extras, featured, stats, mobileFrame }: VariantProps) {
  const total = Math.max(1, payload.count);
  return (
    <div className="mx-auto max-w-[1160px] px-4 sm:px-8 py-10 sm:py-14 space-y-10">
      <header className={`flex ${mobileFrame ? "flex-col gap-4" : "flex-col sm:flex-row sm:items-end sm:justify-between gap-6"} border-b border-white/10 pb-8`}>
        <div className="space-y-2">
          <h1 className="font-display text-[28px] sm:text-[40px] font-semibold tracking-[-0.04em] leading-tight">
            start with any company.
          </h1>
          <p className="text-[13.5px] sm:text-[15px] text-[var(--text-secondary)]">
            A screen that helps you actually understand a stock &mdash; without throwing numbers at you.
          </p>
        </div>
        <div className="w-full sm:w-[300px]">
          <VariantSearch stocks={payload.stocks} />
        </div>
      </header>

      {/* Live 4-Stage Distribution Bar across all 50 stocks */}
      <div className="obsidian-plate rounded-[16px] p-5 space-y-3">
        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
          <span>Index Cycle Snapshot</span>
          <span>50 companies</span>
        </div>
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/6 gap-0.5">
          <div style={{ width: `${(stats.stage2 / total) * 100}%`, backgroundColor: "var(--signal-bull)" }} />
          <div style={{ width: `${(stats.stage1 / total) * 100}%`, backgroundColor: "var(--signal-info)" }} />
          <div style={{ width: `${(stats.stage3 / total) * 100}%`, backgroundColor: "var(--signal-warn)" }} />
          <div style={{ width: `${(stats.stage4 / total) * 100}%`, backgroundColor: "var(--signal-bear)" }} />
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--signal-bull)" }} />Stage 2 · {stats.stage2}</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--signal-info)" }} />Stage 1 · {stats.stage1}</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--signal-warn)" }} />Stage 3 · {stats.stage3}</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--signal-bear)" }} />Stage 4 · {stats.stage4}</span>
        </div>
      </div>

      {/* 3 Compact Spotlight Strips */}
      <div className={`grid gap-3 ${mobileFrame ? "grid-cols-1" : "grid-cols-1 md:grid-cols-3"}`}>
        {featured.map((s) => {
          const ex = extras[s.symbol];
          const sp = ex?.sparkline ?? [];
          return (
            <Link key={s.symbol} href={`/stock/${s.symbol}`} className="obsidian-plate pressable rounded-[14px] p-4 flex items-center justify-between gap-3 hover:border-white/25">
              <div className="flex items-center gap-3 min-w-0">
                <CompanyLogo symbol={s.symbol} companyName={s.company_name} size="sm" />
                <div className="min-w-0">
                  <div className="truncate text-[13.5px] font-semibold">{shortCompanyName(s.company_name)}</div>
                  <div className="font-mono text-[10px] text-[var(--text-muted)] inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: stageDot(s.weinstein_stage_number) }} />
                    {s.symbol} · {fmtPrice(s.current_price)}
                  </div>
                </div>
              </div>
              <div className="h-[22px] w-[58px] shrink-0">
                <Sparkline values={sp} width={58} height={22} positive={sp.length >= 2 ? sp[sp.length - 1] >= sp[0] : undefined} />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Always-Open 3-Way Directory */}
      <VariantDirectory payload={payload} extras={extras} defaultOpen mobileFrame={mobileFrame} />
    </div>
  );
}
