"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Monitor, Smartphone } from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { Sparkline } from "@/components/Sparkline";
import type { StudioStockExtra } from "@/components/StudioHomeClient";
import {
  HeroVariantChiaroscuro,
  HeroVariantObsidianPlinth,
  HeroVariantStoicSplit,
} from "@/components/StoicHeroVariants";
import { fmtPrice } from "@/lib/format";
import { getSectorArt, shortCompanyName } from "@/lib/story";
import type { IndexStockSummary, NiftyIndexPayload } from "@/lib/types";

const HERO_VARIANTS = [
  {
    id: 1,
    code: "01",
    name: "Chiaroscuro Close-Up",
    pitch: "Monumental monochrome portrait on pure #09090A · Zero clutter · Pure sans",
  },
  {
    id: 2,
    code: "02",
    name: "Obsidian Plinth",
    pitch: "Unified Thinker seated on carved obsidian stone · Pure black void · Sans × italic serif",
  },
  {
    id: 3,
    code: "03",
    name: "Stoic Split",
    pitch: "Borderless editorial 2-col on PC · Full portrait on mobile · Zero frames or rock collage",
  },
] as const;

const FEATURED_SYMBOLS = ["HDFCBANK", "TCS", "RELIANCE"] as const;

function getPctChange(values: number[]): number | null {
  if (values.length < 2) return null;
  const first = values[0];
  const last = values[values.length - 1];
  if (!first) return null;
  return ((last - first) / first) * 100;
}

export function HeroVariantsClient({
  payload,
  extras,
}: {
  payload: NiftyIndexPayload;
  extras: Record<string, StudioStockExtra>;
}) {
  const [activeId, setActiveId] = useState<number>(1);
  const [mobileFrame, setMobileFrame] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight") setActiveId((p) => (p >= 3 ? 1 : p + 1));
      if (e.key === "ArrowLeft") setActiveId((p) => (p <= 1 ? 3 : p - 1));
      if (e.key === "1") setActiveId(1);
      if (e.key === "2") setActiveId(2);
      if (e.key === "3") setActiveId(3);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const featured = useMemo(() => {
    const map = new Map<string, IndexStockSummary>();
    for (const s of payload.stocks) map.set(s.symbol, s);
    return FEATURED_SYMBOLS.map((sym) => {
      const stock = map.get(sym);
      if (!stock) return null;
      return {
        stock,
        extra: extras[sym],
        art: getSectorArt(stock.nse_industry),
      };
    }).filter((x): x is NonNullable<typeof x> => x !== null);
  }, [payload.stocks, extras]);

  const active = HERO_VARIANTS[activeId - 1] ?? HERO_VARIANTS[0];

  return (
    <div className="min-h-screen w-full bg-[var(--bg-canvas)] text-[var(--text-primary)] md:pt-[56px]">
      {/* Sleek Sticky 3-Variant Switcher Bar */}
      <div className="sticky top-12 md:top-[56px] z-40 border-b border-white/[0.08] bg-[#09090A]/94 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1140px] flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveId((p) => (p <= 1 ? 3 : p - 1))}
              aria-label="Previous hero variant"
              className="pressable inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25 hover:text-white cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>

            <div className="flex items-center gap-1 rounded-full border border-white/10 bg-[#121214] p-1">
              {HERO_VARIANTS.map((v) => {
                const isOn = v.id === activeId;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setActiveId(v.id)}
                    className={`pressable rounded-full px-3 py-1 text-[11.5px] sm:text-[12px] font-medium transition-all cursor-pointer ${
                      isOn
                        ? "bg-[#F5F5F7] text-[#09090A] font-semibold shadow-sm"
                        : "text-zinc-400 hover:text-zinc-100"
                    }`}
                  >
                    <span className="font-mono text-[10px] mr-1 opacity-70">{v.code}</span>
                    {v.name}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setActiveId((p) => (p >= 3 ? 1 : p + 1))}
              aria-label="Next hero variant"
              className="pressable inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25 hover:text-white cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFrame((p) => !p)}
              className={`pressable hidden md:inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-medium cursor-pointer ${
                mobileFrame
                  ? "border-white/30 bg-white/10 text-white"
                  : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white"
              }`}
            >
              {mobileFrame ? (
                <>
                  <Monitor className="h-3.5 w-3.5" />
                  <span>Full Desktop</span>
                </>
              ) : (
                <>
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>Phone 390px</span>
                </>
              )}
            </button>
            <Link
              href="/"
              className="pressable rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11.5px] text-zinc-400 hover:border-white/25 hover:text-white"
            >
              ← Live Home
            </Link>
          </div>
        </div>

        {/* Quiet 1-line architectural caption */}
        <div className="border-t border-white/[0.05] bg-black/30">
          <div className="mx-auto flex max-w-[1140px] items-center justify-between px-4 py-1.5 sm:px-6 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">
            <span className="truncate">
              <strong className="text-zinc-200">{active.code} · {active.name}</strong>
              <span className="mx-2 opacity-40">—</span>
              <span>{active.pitch}</span>
            </span>
            <span className="hidden sm:inline shrink-0 ml-4">Keys 1 · 2 · 3</span>
          </div>
        </div>
      </div>

      {/* Preview Canvas (Full Desktop or 390px Phone Frame) */}
      <div className={mobileFrame ? "py-8 px-4 flex justify-center" : ""}>
        <div
          className={
            mobileFrame
              ? "w-[390px] overflow-x-clip rounded-[34px] border border-white/15 bg-[var(--bg-canvas)] shadow-[0_40px_120px_-24px_rgba(0,0,0,0.98)]"
              : "w-full overflow-x-clip"
          }
        >
          {/* Active Hero Variant */}
          {activeId === 1 && (
            <HeroVariantChiaroscuro payload={payload} mobileFrame={mobileFrame} />
          )}
          {activeId === 2 && (
            <HeroVariantObsidianPlinth payload={payload} mobileFrame={mobileFrame} />
          )}
          {activeId === 3 && (
            <HeroVariantStoicSplit payload={payload} mobileFrame={mobileFrame} />
          )}

          {/* Live Transition into Section 2 ("start with any company.") so pacing is judged accurately */}
          <div
            className={`mx-auto w-full pb-20 ${
              mobileFrame ? "px-4" : "max-w-[1140px] px-4 sm:px-6 lg:px-8"
            }`}
          >
            <section className="border-t border-[var(--border-subtle)] pt-10 sm:pt-14">
              <div className="mb-6 sm:mb-8">
                <h2
                  className={`font-display font-semibold tracking-[-0.04em] text-[var(--text-primary)] ${
                    mobileFrame ? "text-[22px]" : "text-[22px] sm:text-[32px]"
                  }`}
                >
                  start with any company.
                </h2>
                <p className="mt-1 text-[13px] sm:text-[15px] text-[var(--text-secondary)]">
                  Read deeply. Decide calmly.
                </p>
              </div>

              <div
                className={
                  mobileFrame
                    ? "no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3.5 overflow-x-auto px-4 pb-2"
                    : "no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0"
                }
              >
                {featured.map(({ stock, extra, art }) => {
                  const ret = extra ? getPctChange(extra.sparkline) : null;
                  const up = ret !== null ? ret >= 0 : true;
                  return (
                    <Link
                      key={stock.symbol}
                      href={`/stock/${stock.symbol}`}
                      className={`obsidian-plate pressable group relative flex shrink-0 snap-center flex-col justify-between overflow-hidden rounded-[20px] aspect-[4/5] p-5 hover:border-white/25 ${
                        mobileFrame
                          ? "w-[290px]"
                          : "w-[78vw] max-w-[310px] sm:w-auto sm:max-w-none"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={art}
                        alt={shortCompanyName(stock.company_name)}
                        className="absolute inset-0 h-full w-full object-cover object-center opacity-80 transition-transform duration-700 group-hover:scale-[1.04]"
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            "linear-gradient(180deg, rgba(9,9,10,0.62) 0%, rgba(9,9,10,0.12) 42%, rgba(9,9,10,0.96) 100%)",
                        }}
                      />
                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <CompanyLogo
                          symbol={stock.symbol}
                          companyName={stock.company_name}
                          size="lg"
                        />
                        <span className="rounded-full border border-white/15 bg-black/55 px-2.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-zinc-200 backdrop-blur-md">
                          {stock.symbol}
                        </span>
                      </div>
                      <div className="relative z-10 space-y-2.5">
                        <div>
                          <h3 className="font-display text-[22px] sm:text-[25px] font-semibold tracking-[-0.03em] leading-tight text-white">
                            {shortCompanyName(stock.company_name)}
                          </h3>
                          {extra?.hook && (
                            <p className="mt-1 font-reader italic line-clamp-2 text-[13px] leading-snug text-zinc-300">
                              {extra.hook}
                            </p>
                          )}
                        </div>
                        <div className="flex items-end justify-between gap-3 border-t border-white/14 pt-3">
                          <div>
                            <div className="font-mono text-[15.5px] font-semibold tabular-nums text-white">
                              {fmtPrice(stock.current_price)}
                            </div>
                            {ret !== null && (
                              <div
                                className="font-mono text-[10px] tabular-nums"
                                style={{
                                  color: ret >= 0 ? "var(--signal-bull)" : "var(--signal-bear)",
                                }}
                              >
                                {ret >= 0 ? "+" : ""}
                                {ret.toFixed(1)}% · 6m
                              </div>
                            )}
                          </div>
                          <div className="flex flex-col items-end gap-1.5">
                            {extra && (
                              <div className="h-[22px] w-[62px]">
                                <Sparkline
                                  values={extra.sparkline}
                                  width={62}
                                  height={22}
                                  positive={up}
                                />
                              </div>
                            )}
                            <span className="inline-flex items-center rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-black">
                              Read Data
                            </span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
