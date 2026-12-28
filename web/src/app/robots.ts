import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const disallow = ["/variants", "/hero-variants", "/api/"];
  const blockedAiBots = [
    "GPTBot",
    "ChatGPT-User",
    "OAI-SearchBot",
    "ClaudeBot",
    "Claude-Web",
    "anthropic-ai",
    "Google-Extended",
    "PerplexityBot",
    "Applebot-Extended",
    "CCBot",
    "Bytespider",
    "Meta-ExternalAgent",
    "Meta-ExternalFetcher",
    "FacebookBot",
    "Diffbot",
    "Amazonbot",
    "Omgilibot",
    "Omgili",
    "cohere-ai",
    "ImagesiftBot",
    "YouBot",
  ];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      ...blockedAiBots.map((userAgent) => ({ userAgent, disallow: "/" })),
    ],
    sitemap: "https://scripr.in/sitemap.xml",
    host: "https://scripr.in",
  };
}
