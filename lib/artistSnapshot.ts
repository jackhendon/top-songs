import snapshotJson from "@/data/artist-snapshot.json";
import type { ArtistSnapshot } from "./types";

// The JSON is keyed by slug. Casting through unknown stops TypeScript from
// inferring a type with about 3,000 keys, which slows down type checking.
const SNAPSHOT = snapshotJson as unknown as Record<string, ArtistSnapshot>;

export function getArtistSnapshot(slug: string): ArtistSnapshot | undefined {
  return SNAPSHOT[slug];
}

/**
 * Whether we have enough data on this artist to let search engines index the
 * page. Two cases are left out:
 *
 * - `error`: no Kworb page, so no tracks or stream counts.
 * - `exactMatch === false`: Spotify's search returned a different artist. For
 *   example /artist/v found Vybz Kartel. The page still plays, but stays out of
 *   search results until the match is fixed in data/artist-overrides.json.
 */
export function hasStats(
  record: ArtistSnapshot | undefined,
): record is ArtistSnapshot & { topTen: NonNullable<ArtistSnapshot["topTen"]> } {
  return Boolean(
    record &&
      !record.error &&
      record.exactMatch !== false &&
      record.topTen?.length,
  );
}

const SNAPSHOT_SLUGS = Object.keys(SNAPSHOT);

export const INDEXABLE_SLUGS = SNAPSHOT_SLUGS.filter((slug) =>
  hasStats(SNAPSHOT[slug]),
);

/** Every slug we have, with or without stats. One page each. */
export const KNOWN_SLUGS: readonly string[] = SNAPSHOT_SLUGS;

const KNOWN_SLUG_SET = new Set(SNAPSHOT_SLUGS);

/**
 * Whether we have this slug at all. Used to turn away unknown slugs before any
 * network call, so a made-up URL cannot trigger a Spotify lookup.
 */
export function isKnownArtistSlug(slug: string): boolean {
  return KNOWN_SLUG_SET.has(slug);
}
