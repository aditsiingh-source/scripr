import type { Metadata } from "next";
import { getNiftyIndex } from "@/lib/data";
import { SavedPageClient } from "@/components/SavedPageClient";

export const metadata: Metadata = {
  title: "Saved · scripr.in",
  description: "Your saved Nifty 500 stocks on scripr.in.",
};

export default function SavedPage() {
  const idx = getNiftyIndex();
  return <SavedPageClient stocks={idx.stocks} />;
}
