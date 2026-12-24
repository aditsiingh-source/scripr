import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { FinancialsPanel } from "@/components/FinancialsPanel";
import { ValuationSandbox } from "@/components/ValuationSandbox";
import { getAllSymbols, getStockDetail } from "@/lib/data";
import { shortCompanyName } from "@/lib/story";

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
    <div className="mx-auto max-w-5xl px-3 sm:px-6 pb-28 pt-4 sm:pt-20 space-y-8">
      <div className="space-y-5">
        <Link
          href={`/stock/${sym}`}
          className="pressable inline-flex items-center gap-1.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {shortName}
        </Link>

        <div className="flex items-center gap-3.5 sm:gap-4 border-b border-[var(--border-subtle)] pb-6">
          <CompanyLogo
            symbol={sym}
            companyName={stock.meta.company_name}
            website={stock.meta.website}
            size="md"
            className="shrink-0 sm:h-12 sm:w-12"
          />
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
              Deep Dive
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] truncate">
              {shortName}
            </h1>
          </div>
        </div>
      </div>

      <FinancialsPanel
        symbol={sym}
        financials={stock.financials}
        health={stock.health}
        market={stock.market}
        isFinancial={stock.meta.is_financial}
      />

      <ValuationSandbox
        market={stock.market}
        health={stock.health}
        isFinancial={stock.meta.is_financial}
      />
    </div>
  );
}
