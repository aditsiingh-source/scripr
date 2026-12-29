import type { Metadata } from "next";
import Script from "next/script";
import { Inter_Tight, JetBrains_Mono, Libre_Franklin, Newsreader } from "next/font/google";
import { getNiftyIndex, safeJsonLd } from "@/lib/data";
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
  metadataBase: new URL("https://scripr.in"),
  title: {
    default: "scripr.in — Fundamental Analysis, Every Stock Explained Simple",
    template: "%s | scripr.in",
  },
  description:
    "Fundamental analysis for all 500 Nifty 500 Indian stocks — every stock explained simple. Business overview, revenue split, shareholding, valuation, sector analysis, and financial statements. Free, no login.",
  keywords: [
    "scripr",
    "scripr.in",
    "every stock explained simple",
    "Indian stock screener",
    "Nifty 500 stocks",
    "Nifty 50 screener",
    "NSE share price",
    "fundamental analysis India",
    "Indian sector analysis",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://scripr.in",
    siteName: "scripr.in",
    title: "scripr.in — Fundamental Analysis, Every Stock Explained Simple",
    description:
      "Fundamental analysis for all 500 Nifty 500 Indian stocks — every stock explained simple. Free, no login.",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "scripr.in — Fundamental analysis made for the clarity of your mind",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@scripr_in",
    title: "scripr.in — Fundamental Analysis, Every Stock Explained Simple",
    description:
      "Fundamental analysis for all 500 Nifty 500 Indian stocks — every stock explained simple.",
    images: ["/og.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
      { url: "/icon.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
};

const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "scripr.in",
      legalName: "rrainbbow consultancy",
      url: "https://scripr.in",
      logo: "https://scripr.in/icon.png",
      email: "scripr.in@gmail.com",
      sameAs: [
        "https://x.com/scripr_in",
        "https://instagram.com/scripr.in",
        "https://youtube.com/@Scripr",
      ],
    },
    {
      "@type": "WebSite",
      name: "scripr.in",
      url: "https://scripr.in",
      description:
        "Fundamental analysis for all 500 Nifty 500 Indian stocks — every stock explained simple. Business overview, revenue split, shareholding, debt vs equity, P/E & P/B valuation, sector analysis, and financial statements.",
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: "https://scripr.in/search?q={search_term_string}",
        },
        "query-input": "required name=search_term_string",
      },
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const idx = getNiftyIndex();
  const tickers = idx.stocks
    .filter((s) => (s.universe ?? "NIFTY50") === "NIFTY50")
    .slice(0, 50)
    .map((s) => ({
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
      className={`dark ${interTight.variable} ${libreFranklin.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <link rel="preload" as="image" href="/art/the-thinker.webp" type="image/webp" />
        <link rel="preload" as="image" href="/art/obsidian-side-left.webp" type="image/webp" />
        <link rel="preload" as="image" href="/art/obsidian-side-right.webp" type="image/webp" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('scripr-theme');var theme=(t==='light'||t==='dark')?t:'dark';var r=document.documentElement;r.setAttribute('data-theme',theme);r.classList.toggle('dark',theme==='dark');r.style.colorScheme=theme;}catch(e){}})();`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(SITE_JSON_LD) }}
        />
      </head>
      <body className="font-sans">
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-N499WXSQRY"
          strategy="lazyOnload"
        />
        <Script id="google-analytics" strategy="lazyOnload">
          {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-N499WXSQRY');`}
        </Script>
        <AppShell tickers={tickers}>{children}</AppShell>
      </body>
    </html>
  );
}
