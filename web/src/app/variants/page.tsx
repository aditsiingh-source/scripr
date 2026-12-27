import type { Metadata } from "next";
import { getNiftyIndex, getStockDetail } from "@/lib/data";
import { fmtPct } from "@/lib/format";
import {
  getPriceTagVerdict,
  getStockHookFromSummary,
} from "@/lib/story";
import type { StudioStockExtra } from "@/components/StudioHomeClient";
import { HomeVariantsClient } from "@/components/HomeVariantsClient";

export const metadata: Metadata = {
  title: "Homepage Variants — scripr.in",
  description:
    "Compare three live mobile-first obsidian homepage directions.",
  robots: { index: false, follow: false },
};

export default function VariantsPage() {
  const payload = getNiftyIndex();

  const extras: Record<string, StudioStockExtra> = {};
  for (const s of payload.stocks) {
    const detail = getStockDetail(s.symbol);
    const sparkline = detail
      ? detail.price_history_weekly
          .slice(-26)
          .map((b) => b.close)
          .filter((v): v is number => typeof v === "number")
      : [];

    const priceTag = detail ? getPriceTagVerdict(detail) : null;
    const valZone = priceTag?.band?.zone ?? null;
    const hook = getStockHookFromSummary(s, valZone);

    extras[s.symbol] = {
      sparkline,
      valZone,
      hook,
      priceTagLabel: priceTag?.label ?? "Fairly Priced",
      reflectionBody: hook,
      reflectionHighlight: "",
      multipleText: priceTag?.multipleText ?? "—",
      roeText:
        detail?.health?.roe_pct !== null && detail?.health?.roe_pct !== undefined
          ? fmtPct(detail.health.roe_pct, false, 1)
          : s.roe_pct !== null && s.roe_pct !== undefined
            ? fmtPct(s.roe_pct, false, 1)
            : "—",
      rs6mText:
        detail?.stage_analysis?.weinstein?.rs_6m_vs_nifty_pct !== null &&
        detail?.stage_analysis?.weinstein?.rs_6m_vs_nifty_pct !== undefined
          ? fmtPct(detail.stage_analysis.weinstein.rs_6m_vs_nifty_pct, true, 1)
          : s.rs_6m_vs_nifty_pct !== null && s.rs_6m_vs_nifty_pct !== undefined
            ? fmtPct(s.rs_6m_vs_nifty_pct, true, 1)
            : "—",
    };
  }

  return <HomeVariantsClient payload={payload} extras={extras} />;
}
