import { AUTOCOMPLETE_ARTISTS } from "./artistAutocompleteData";
import type { ArtistAutocompleteItem } from "./artistAutocomplete";

/**
 * The slugs in the artist list were made by stripping accents and symbols from
 * each name. Most work, even if some look odd ("bob-marley--the-wailers"). A
 * name made only of symbols ("¥$") gives an empty slug, which cannot work.
 *
 * Artists without a working slug are left out of the sitemap and directory.
 * Odd-looking slugs are kept, because changing them would mean redirecting
 * pages Google has already indexed.
 */

/** A slug that works as a URL. */
function isUsableArtistSlug(slug: string): boolean {
  return slug.length > 0 && /^[a-z0-9-]+$/.test(slug) && !slug.startsWith("-");
}

/**
 * Every artist with a working URL. Use this, not AUTOCOMPLETE_ARTISTS, when
 * building links.
 */
export const DIRECTORY_ARTISTS: ArtistAutocompleteItem[] =
  AUTOCOMPLETE_ARTISTS.filter((a) => isUsableArtistSlug(a.slug));

/** Artists with no working slug. Each needs a slug set by hand. */
const UNROUTABLE_ARTISTS: ArtistAutocompleteItem[] =
  AUTOCOMPLETE_ARTISTS.filter((a) => !isUsableArtistSlug(a.slug));

/**
 * Fails the build if any artist has no working URL. Otherwise a broken link
 * would go into the sitemap and the directory with no error.
 */
export function assertAllSlugsRoutable(): void {
  if (UNROUTABLE_ARTISTS.length === 0) return;

  const names = UNROUTABLE_ARTISTS.map(
    (a) => `${JSON.stringify(a.name)} -> ${JSON.stringify(a.slug)}`,
  ).join(", ");

  throw new Error(
    `${UNROUTABLE_ARTISTS.length} artist(s) in data/artists.json have no routable slug: ${names}. ` +
      `Assign a slug by hand: folding the name produced nothing usable.`,
  );
}
