import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { ObsidianVeinBg, getObsidianVariant } from "@/components/ObsidianVeinBg";
import { FinancialsPanel } from "@/components/FinancialsPanel";
import { getAllSymbols, getStockDetail } from "@/lib/data";
import { shortCompanyName } from "@/lib/story";

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllSymbols().map((symbol) => ({ symbol }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  const { symbol } = await params;
  const stock = getStockDetail(symbol);
  if (!stock) return { title: "Deep Dive Not Found — scripr.in" };
  return {
    title: `${stock.meta.symbol} Deep Dive — Financials & Valuation | scripr.in`,
    description: `4-year audited statements, CSV export, and valuation sandbox for ${stock.meta.company_name}.`,
  };
}

export default async function StockDeepDivePage({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  const { symbol } = await params;
  const stock = getStockDetail(symbol);
  if (!stock) notFound();

  const sym = stock.meta.symbol;
  const shortName = shortCompanyName(stock.meta.company_name);

  return (
    <div className="mx-auto max-w-5xl px-3 sm:px-6 pb-28 pt-3 sm:pt-20 space-y-8">
      <div className="space-y-4">
        <Link
          href={`/stock/${sym}`}
          className="pressable inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {shortName}
        </Link>

        {/* Obsidian Gallery Hero — matches the main stock page top card */}
        <section className="hero-theme-invert dossier-enter-hero relative overflow-hidden rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
          <div className="relative overflow-hidden p-4 pb-5 sm:p-10 sm:pb-8 lg:p-12 lg:pb-10">
            <ObsidianVeinBg variant={getObsidianVariant(sym)} />

            <div className="relative z-10 flex flex-col gap-5 sm:gap-8">
              {/* Connective Tissue Breadcrumb (desktop only) */}
              <div className="hidden sm:flex flex-nowrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="truncate max-w-[180px] text-xs text-[var(--text-muted)]">
                    {stock.meta.nse_industry}
                  </span>
                  <span className="text-[var(--text-muted)] text-xs">/</span>
                  <span className="font-mono text-xs text-[var(--text-muted)]">
                    {sym}
                  </span>
                  <span className="text-[var(--text-muted)] text-xs">/</span>
                  <span className="font-mono text-xs text-[var(--text-primary)]">
                    Deep Dive
                  </span>
                </div>
              </div>

              {/* Identity (Logo + Name + Ticker · Deep Dive) */}
              <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                <CompanyLogo
                  symbol={sym}
                  companyName={stock.meta.company_name}
                  website={stock.meta.website}
                  size="lg"
                  className="shrink-0 sm:h-16 sm:w-16"
                />
                <div className="min-w-0">
                  <h1 className="font-display hero-tight text-[24px] sm:text-5xl lg:text-[4rem] font-semibold text-[var(--text-primary)] leading-[1.02] break-words">
                    {shortName}
                  </h1>
                  <p className="mt-1 font-mono text-[11px] sm:text-xs text-[var(--text-secondary)]">
                    {sym} · Deep Dive
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <FinancialsPanel
        symbol={sym}
        financials={stock.financials}
        health={stock.health}
        market={stock.market}
        isFinancial={stock.meta.is_financial}
      />
    </div>
  );
}
