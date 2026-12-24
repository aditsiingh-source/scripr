import { notFound } from "next/navigation";
import { getAllSymbols, getPeers, getStockDetail } from "@/lib/data";
import { StoryDossierClient } from "@/components/StoryDossierClient";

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
  if (!stock) return { title: "Stock Not Found — scripr.in" };
  return {
    title: `${stock.meta.symbol} — ${stock.meta.company_name} | scripr.in`,
    description: `Read ${stock.meta.company_name} in 5 minutes: business story, market trend, historical price tag, and honest balance.`,
  };
}

export default async function StockDetailPage({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  const { symbol } = await params;
  const stock = getStockDetail(symbol);
  if (!stock) notFound();

  const peers = getPeers(stock.meta.symbol, stock.meta.nse_industry, 5);
  return <StoryDossierClient stock={stock} peers={peers} />;
}
