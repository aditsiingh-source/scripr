import type { Metadata } from "next";
import { buildSectorsPagePayload } from "@/lib/sectorsServer";
import { SectorsClient } from "@/components/sectors/SectorsClient";

export const metadata: Metadata = {
  title: "Sectors & Index Analysis",
  description:
    "Explore India's 20 Nifty 500 sectors and Nifty 50 / Next 50 / 500 index anatomy — proportional market weight, real 5-year ₹100 sector races, valuation vs market median, and internal breadth.",
  alternates: {
    canonical: "/sectors",
  },
  openGraph: {
    type: "website",
    url: "https://scripr.in/sectors",
    siteName: "scripr.in",
    title: "Sectors & Index Analysis | scripr.in",
    description:
      "See where India's ₹425L Cr market lives — proportional sector weights, 5-year ₹100 sector races vs Nifty 500, and index anatomy.",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "scripr.in — Indian Sectoral & Index Analysis",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@scripr_in",
    title: "Sectors & Index Analysis | scripr.in",
    description:
      "Visual sectoral & index analysis of all 500 Nifty 500 companies on scripr.in.",
    images: ["/og.png"],
  },
};

export default function SectorsPage() {
  const payload = buildSectorsPagePayload();
  return <SectorsClient payload={payload} />;
}
