import { getNiftyIndex, getStockDetail } from "@/lib/data";
import {
  StudioHomeClient,
  type StudioStockExtra,
} from "@/components/StudioHomeClient";

export default function HomePage() {
  const payload = getNiftyIndex();

  // Keep all 50 Nifty 50 symbols for the 5x10 marching ribbon,
  // but only compute 26-week sparklines for the 12 featured directory cards.
  const nifty50Only = payload.stocks.filter(
    (s) => (s.universe ?? "NIFTY50") === "NIFTY50"
  );
  const topOrder = ["HDFCBANK", "RELIANCE", "TCS", "BHARTIARTL", "ITC"];
  const bySym = new Map(nifty50Only.map((s) => [s.symbol, s]));
  const topFive = topOrder
    .map((sym) => bySym.get(sym))
    .filter((s): s is (typeof nifty50Only)[number] => Boolean(s));
  const restTop = nifty50Only
    .filter((s) => !topOrder.includes(s.symbol))
    .sort((a, b) => (b.market_cap_cr ?? 0) - (a.market_cap_cr ?? 0));
  const featuredTwelve = [...topFive, ...restTop].slice(0, 12);

  const extras: Record<string, StudioStockExtra> = {};
  for (const s of featuredTwelve) {
    const detail = getStockDetail(s.symbol);
    const sparkline = detail
      ? detail.price_history_weekly
          .slice(-26)
          .map((b) => b.close)
          .filter((v): v is number => typeof v === "number")
      : [];

    extras[s.symbol] = {
      sparkline,
      valZone: null,
      hook: "",
      priceTagLabel: "",
      reflectionBody: "",
      reflectionHighlight: "",
      multipleText: "—",
      roeText: "—",
      rs6mText: "—",
    };
  }

  const slimPayload = {
    ...payload,
    count: payload.stocks.length,
    stocks: nifty50Only,
  };

  return <StudioHomeClient payload={slimPayload} extras={extras} />;
}
