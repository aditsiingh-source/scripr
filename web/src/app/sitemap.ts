import type { MetadataRoute } from "next";
import { getNiftyIndex } from "@/lib/data";

const SITE_URL = "https://scripr.in";

export default function sitemap(): MetadataRoute.Sitemap {
  const idx = getNiftyIndex();
  const lastModified = idx.nifty_last_date
    ? new Date(`${idx.nifty_last_date}T00:00:00Z`)
    : new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/search`, lastModified, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/sectors`, lastModified, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/about`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/privacy`, lastModified, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/terms`, lastModified, changeFrequency: "yearly", priority: 0.3 },
  ];

  const stockRoutes: MetadataRoute.Sitemap = idx.stocks.map((s) => ({
    url: `${SITE_URL}/stock/${encodeURIComponent(s.symbol)}`,
    lastModified,
    changeFrequency: "daily",
    priority: (s.universe ?? "NIFTY50") === "NIFTY50" ? 0.9 : 0.7,
  }));

  const deepDiveRoutes: MetadataRoute.Sitemap = idx.stocks.map((s) => ({
    url: `${SITE_URL}/stock/${encodeURIComponent(s.symbol)}/deep-dive`,
    lastModified,
    changeFrequency: "weekly",
    priority: (s.universe ?? "NIFTY50") === "NIFTY50" ? 0.7 : 0.5,
  }));

  return [...staticRoutes, ...stockRoutes, ...deepDiveRoutes];
}
