import { MetadataRoute } from "next";

const baseUrl =
  process.env.NEXT_PUBLIC_BASE_URL || "https://www.topsongs.io";

// Of no use in search results, and most cost a function call.
// /directory?q= can produce endless search result pages.
const NEVER_CRAWL = ["/api/", "/ingest/", "/songs/", "/directory?q="];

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

// AI crawlers are allowed. Showing up in AI answers is worth the cost.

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
