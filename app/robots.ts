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

// AI training crawlers. They may help the site show up in model answers, so
// they keep the home page, the games and the FAQ, but not the ~3,000 artist
// pages and the directory, which are where the ISR read budget goes. AI search
// and user-triggered fetchers (OAI-SearchBot, ChatGPT-User, PerplexityBot,
// Claude-SearchBot, Claude-User) are deliberately not listed: they send real
// referrals, so they fall under the default rule. Google-Extended and
// Applebot-Extended are opt-out tokens that never fetch anything, so listing
// them would change nothing about crawl load.
const AI_TRAINING_BOTS = [
  "GPTBot",
  "ClaudeBot",
  "CCBot",
  "meta-externalagent",
  "Amazonbot",
];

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
      {
        userAgent: AI_TRAINING_BOTS,
        allow: "/",
        disallow: [...NEVER_CRAWL, "/artist/", "/directory"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
