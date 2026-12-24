import { MetadataRoute } from "next";

const baseUrl =
  process.env.NEXT_PUBLIC_BASE_URL || "https://www.topsongs.io";

// Of no use in search results, and each fetch costs a function call.
// /directory?q= can produce endless search result pages.
const NEVER_CRAWL = ["/api/", "/ingest/", "/directory?q="];

// SEO tools and scrapers. They send no visitors, and Vercel bills for every
// artist page they fetch.
const NO_VALUE_BOTS = [
  "AhrefsBot",
  "SemrushBot",
  "MJ12bot",
  "DotBot",
  "DataForSeoBot",
  "BLEXBot",
  "PetalBot",
  "Bytespider",
];

// 30 seconds is about 2,900 pages a day per crawler, so each one can still
// fetch the whole site (~3,200 URLs) roughly once a day. Stream counts change
// weekly, so that is plenty fresh, and it caps how hard any single crawler
// can hit the ISR read budget.
const CRAWL_DELAY_SECONDS = 30;

// AI crawlers are allowed. Showing up in AI answers is worth the cost.

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        // Google ignores Crawl-delay and warns about it, so it gets its own
        // group without one.
        userAgent: "Googlebot",
        allow: "/",
        disallow: NEVER_CRAWL,
      },
      {
        // Everyone else, AI crawlers included, may crawl everything but at
        // most one page every CRAWL_DELAY_SECONDS. Bing, Yandex, ClaudeBot
        // and most other well-behaved crawlers honour it.
        userAgent: "*",
        allow: "/",
        disallow: NEVER_CRAWL,
        crawlDelay: CRAWL_DELAY_SECONDS,
      },
      {
        userAgent: NO_VALUE_BOTS,
        disallow: "/",
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
