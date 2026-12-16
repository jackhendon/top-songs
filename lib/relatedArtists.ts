import relatedJson from "@/data/related-artists.json";
import { getArtistSnapshot, hasStats } from "./artistSnapshot";

// Built by scripts/build-related-artists.mjs. Cast through unknown so
// TypeScript does not infer a type for every slug.
const RELATED = relatedJson as unknown as Record<string, string[]>;

export interface RelatedArtist {
  slug: string;
  name: string;
}

/**
 * Related artists for a slug, with display names.
 *
 * Uses hasStats, the same check as the sitemap, so we never link to a page
 * kept out of search results. Also removes duplicates by Spotify ID, since two
 * slugs can point to the same artist (/artist/v and /artist/vybz-kartel).
 */
export function getRelatedArtists(slug: string, limit = 12): RelatedArtist[] {
  const slugs = RELATED[slug] ?? [];
  const seen = new Set<string>();
  const out: RelatedArtist[] = [];

  for (const s of slugs) {
    if (out.length >= limit) break;

    const record = getArtistSnapshot(s);
    if (!hasStats(record)) continue;

    const identity = record.spotifyId ?? s;
    if (seen.has(identity)) continue;
    seen.add(identity);

    out.push({ slug: s, name: record.spotifyName || record.name });
  }

  return out;
}
