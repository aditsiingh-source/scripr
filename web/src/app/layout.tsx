import type { Metadata } from "next";
import { Inter_Tight, JetBrains_Mono, Libre_Franklin, Newsreader } from "next/font/google";
import { getNiftyIndex } from "@/lib/data";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const libreFranklin = Libre_Franklin({
  subsets: ["latin"],
  variable: "--font-libre-franklin",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
  weight: ["400", "500"],
  style: ["normal", "italic"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "scripr.in — A stock screener that doesn't throw numbers at you.",
  description:
    "Numbers are free everywhere. Understanding any Nifty 50 business in five calm minutes — business, trend, price tag, and honest balance — starts here.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const idx = getNiftyIndex();
  const tickers = idx.stocks.map((s) => ({
    symbol: s.symbol,
    company_name: s.company_name,
    nse_industry: s.nse_industry,
    weinstein_stage_number: s.weinstein_stage_number,
  }));

  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={`${interTight.variable} ${libreFranklin.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('scripr-theme');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="font-sans">
        <AppShell tickers={tickers}>{children}</AppShell>
      </body>
    </html>
  );
}
