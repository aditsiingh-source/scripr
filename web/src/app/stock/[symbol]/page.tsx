import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllSymbols, getPeerAverages, getPeers, getStockDetail, safeJsonLd } from "@/lib/data";
import { STOCK_FOOTPRINTS } from "@/data/stockFootprints";
import { shortCompanyName } from "@/lib/story";
import { StoryDossierClient } from "@/components/StoryDossierClient";

export const dynamicParams = false;

const SITE_URL = "https://scripr.in";

function fmtCapShort(val: number | null): string | null {
  if (val === null || !Number.isFinite(val) || val <= 0) return null;
  if (val >= 100000) return `₹${(val / 100000).toFixed(2)}L Cr`;
  if (val >= 1000) return `₹${(val / 1000).toFixed(1)}k Cr`;
  return `₹${Math.round(val)} Cr`;
}

export function generateStaticParams() {
  return getAllSymbols().map((symbol) => ({ symbol }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ symbol: string }>;
}): Promise<Metadata> {
  const { symbol } = await params;
  const stock = getStockDetail(symbol);
  if (!stock) {
    return {
      title: "Stock Not Found",
      robots: { index: false, follow: false },
    };
  }

  const sym = stock.meta.symbol;
  const name = stock.meta.company_name;
  const shortName = shortCompanyName(name);
  const price = stock.market.current_price
    ? `₹${Math.round(stock.market.current_price).toLocaleString("en-IN")}`
    : null;
  const mcap = fmtCapShort(stock.market.market_cap_cr);
  const pe = stock.valuation_bands?.pe?.current
    ? `${stock.valuation_bands.pe.current.toFixed(1)}x`
    : stock.market.trailing_pe
      ? `${stock.market.trailing_pe.toFixed(1)}x`
      : null;
  const pb = stock.valuation_bands?.pb?.current
    ? `${stock.valuation_bands.pb.current.toFixed(1)}x`
    : stock.market.price_to_book
      ? `${stock.market.price_to_book.toFixed(1)}x`
      : null;

  const stats: string[] = [];
  if (price) stats.push(`Price ${price}`);
  if (mcap) stats.push(`Market Cap ${mcap}`);
  if (pe) stats.push(`P/E ${pe}`);
  if (pb) stats.push(`P/B ${pb}`);

  const statsLine = stats.length ? ` ${stats.join(" · ")}.` : "";
  const title = `${shortName} (${sym}) Share Price, Chart & Fundamentals`;
  const description = `${name} (${sym}) —${statsLine} Explore business overview, India footprint, annual & quarterly momentum, peer averages, vs. Nifty 500 chart, dividends, and leadership in plain English.`;
  const canonicalUrl = `${SITE_URL}/stock/${encodeURIComponent(sym)}`;

  return {
    title,
    description,
    keywords: [
      `${sym} share price`,
      `${shortName} share price`,
      `${name} stock analysis`,
      `${shortName} PE ratio`,
      `${shortName} fundamentals`,
      `${shortName} quarterly results`,
      `${sym} NSE`,
      stock.meta.nse_industry,
    ],
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "article",
      url: canonicalUrl,
      siteName: "scripr.in",
      title: `${title} | scripr.in`,
      description,
      images: [
        {
          url: "/og.png",
          width: 1200,
          height: 630,
          type: "image/png",
          alt: `${shortName} on scripr.in`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      site: "@scripr_in",
      title: `${title} | scripr.in`,
      description,
      images: ["/og.png"],
    },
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

  const sym = stock.meta.symbol;
  const name = stock.meta.company_name;
  const shortName = shortCompanyName(name);
  const peers = getPeers(sym, stock.meta.nse_industry, 5);
  const peerAverages = getPeerAverages(sym, stock.meta.nse_industry);
  const footprint = STOCK_FOOTPRINTS[sym.toUpperCase()] ?? null;
  const canonicalUrl = `${SITE_URL}/stock/${encodeURIComponent(sym)}`;

  // Build factual Q&A pairs strictly from real filing/market data for search & AI answer engines
  const faqEntities: Array<{ "@type": "Question"; name: string; acceptedAnswer: { "@type": "Answer"; text: string } }> = [];

  if (stock.meta.business_summary) {
    faqEntities.push({
      "@type": "Question",
      name: `What does ${name} (${sym}) do?`,
      acceptedAnswer: {
        "@type": "Answer",
        text: stock.meta.business_summary.slice(0, 600),
      },
    });
  }

  const price = stock.market.current_price
    ? `₹${stock.market.current_price.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
    : null;
  const mcap = fmtCapShort(stock.market.market_cap_cr);
  if (price || mcap) {
    const parts: string[] = [];
    if (price) parts.push(`trades at around ${price} per share`);
    if (mcap) parts.push(`has a market capitalization of ${mcap}`);
    faqEntities.push({
      "@type": "Question",
      name: `What is ${shortName} (${sym}) share price and market cap?`,
      acceptedAnswer: {
        "@type": "Answer",
        text: `${name} (${sym}) ${parts.join(" and ")} in the ${stock.meta.nse_industry} sector on NSE India.`,
      },
    });
  }

  const peVal = stock.valuation_bands?.pe?.current ?? stock.market.trailing_pe;
  const pbVal = stock.valuation_bands?.pb?.current ?? stock.market.price_to_book;
  if (peVal || pbVal) {
    const ratioParts: string[] = [];
    if (peVal && Number.isFinite(peVal)) ratioParts.push(`P/E ratio is ${peVal.toFixed(1)}x`);
    if (pbVal && Number.isFinite(pbVal)) ratioParts.push(`P/B ratio is ${pbVal.toFixed(1)}x`);
    if (ratioParts.length > 0) {
      faqEntities.push({
        "@type": "Question",
        name: `What is the P/E and P/B ratio of ${shortName} (${sym})?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `${name} (${sym}) ${ratioParts.join(" and ")}.`,
        },
      });
    }
  }

  const own = stock.ownership;
  if (own && (own.promoters_pct !== null || own.fii_pct !== null || own.dii_pct !== null)) {
    const ownParts: string[] = [];
    if (typeof own.promoters_pct === "number") ownParts.push(`Promoters: ${own.promoters_pct.toFixed(2)}%`);
    if (typeof own.fii_pct === "number") ownParts.push(`FII: ${own.fii_pct.toFixed(2)}%`);
    if (typeof own.dii_pct === "number") ownParts.push(`DII: ${own.dii_pct.toFixed(2)}%`);
    if (typeof own.public_pct === "number") ownParts.push(`Public: ${own.public_pct.toFixed(2)}%`);
    if (ownParts.length > 0) {
      const asOfNote = own.as_of ? ` (as of ${own.as_of})` : "";
      faqEntities.push({
        "@type": "Question",
        name: `Who owns ${shortName} (${sym})?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `Shareholding pattern of ${name} (${sym})${asOfNote}: ${ownParts.join(", ")}.`,
        },
      });
    }
  }

  const divYield = stock.market.dividend_yield_pct;
  if (typeof divYield === "number" && Number.isFinite(divYield)) {
    faqEntities.push({
      "@type": "Question",
      name: `Does ${shortName} (${sym}) pay a dividend?`,
      acceptedAnswer: {
        "@type": "Answer",
        text:
          divYield > 0
            ? `Yes. ${name} (${sym}) currently has a dividend yield of ${divYield.toFixed(2)}%.`
            : `${name} (${sym}) currently has a 0% dividend yield or does not pay a regular dividend.`,
      },
    });
  }

  const graph: Array<Record<string, unknown>> = [
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Search Stocks", item: `${SITE_URL}/search` },
        {
          "@type": "ListItem",
          position: 3,
          name: `${shortName} (${sym})`,
          item: canonicalUrl,
        },
      ],
    },
    {
      "@type": "Corporation",
      name,
      alternateName: sym,
      tickerSymbol: `NSE:${sym}`,
      url: canonicalUrl,
      ...(stock.meta.website ? { sameAs: stock.meta.website } : {}),
      ...(stock.meta.isin ? { identifier: stock.meta.isin } : {}),
      description:
        stock.meta.business_summary?.slice(0, 400) ||
        `${name} (${sym}) operates in the ${stock.meta.nse_industry} sector in India.`,
    },
  ];

  if (faqEntities.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: faqEntities,
    });
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": graph,
  };

  // Pass only the weekly fields used by StoryPriceChart & Snapshot Slides (cuts RSC payload ~45%)
  const slimStock = {
    ...stock,
    price_history_weekly: (stock.price_history_weekly ?? []).slice(-260).map((b) => ({
      date: b.date,
      open: null,
      high: null,
      low: null,
      close: b.close,
      volume: null,
      ma30w: null,
      nifty_close: b.nifty_close ?? null,
      nifty500_close: b.nifty500_close ?? null,
      rs_norm: null,
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <StoryDossierClient
        stock={slimStock}
        peers={peers}
        peerAverages={peerAverages}
        footprint={footprint}
      />
    </>
  );
}
