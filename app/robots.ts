import { MetadataRoute } from "next";

const baseUrl =
  process.env.NEXT_PUBLIC_BASE_URL || "https://www.topsongs.io";

// Never useful in a search result, and each fetch is a function invocation.
// /directory?q= is an unbounded space of search-result pages.
const NEVER_CRAWL = ["/api/", "/ingest/", "/directory?q="];

// SEO-tool and scraper crawlers. They send no visitors, and every artist page
// they fetch is a billed ISR read (roughly 6 x 8 KB units per page).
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

// AI crawlers, training and search alike, are deliberately not listed: being
// in model training data and AI answers is worth the crawl cost, so they fall
// under the default rule.

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: NEVER_CRAWL,
      },
      {
        userAgent: NO_VALUE_BOTS,
        disallow: "/",
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
