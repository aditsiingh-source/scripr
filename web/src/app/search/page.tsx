import type { Metadata } from "next";
import { getNiftyIndex } from "@/lib/data";
import { SearchPageClient } from "@/components/SearchPageClient";

export const metadata: Metadata = {
  title: "Search",
  description:
    "Search and filter all Nifty 500 companies by name, ticker, market cap, sector, index, stage, and phase.",
};

export default function SearchPage() {
  const idx = getNiftyIndex();
  return <SearchPageClient stocks={idx.stocks} />;
}
