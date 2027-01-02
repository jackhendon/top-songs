import { compareTwoStrings } from "string-similarity";
import { AUTOCOMPLETE_ARTISTS } from "./artistAutocompleteData";

export interface ArtistAutocompleteItem {
  name: string; // "Taylor Swift"
  slug: string; // "taylor-swift"
}

export function getPopularSuggestions(
  count: number = 8,
): ArtistAutocompleteItem[] {
  return AUTOCOMPLETE_ARTISTS.slice(0, count);
}

/**
 * Finds artists for the search box. Names that start with the query come
 * first, then names that contain it, then close spellings.
 */
export function searchArtists(
  query: string,
  maxResults: number = 8,
): ArtistAutocompleteItem[] {
  if (!query.trim()) {
    return [];
  }

  const lowerQuery = query.toLowerCase().trim();
  const results: Array<{ item: ArtistAutocompleteItem; score: number }> = [];

  for (const artist of AUTOCOMPLETE_ARTISTS) {
    const lowerName = artist.name.toLowerCase();

    // Starts with the query.
    if (lowerName.startsWith(lowerQuery)) {
      results.push({ item: artist, score: 100 });
      continue;
    }

    // Contains the query.
    if (lowerName.includes(lowerQuery)) {
      results.push({ item: artist, score: 50 });
      continue;
    }

    // Close spelling, scored below 50 by similarity.
    const similarity = compareTwoStrings(lowerQuery, lowerName);
    if (similarity > 0.5) {
      results.push({ item: artist, score: similarity * 49 });
    }

    // Stop once there are plenty of matches.
    if (results.length >= maxResults * 2) {
      break;
    }
  }

  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, maxResults)
    .map((r) => r.item);
}

/** Lower case, with no accents, spaces or punctuation. Keeps every alphabet. */
function foldName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

/**
 * The artist meant by a name typed in full: the same name ignoring accents and
 * punctuation, or the best suggestion if there is none.
 */
export function findArtist(query: string): ArtistAutocompleteItem | undefined {
  const target = foldName(query);
  const exact =
    target && AUTOCOMPLETE_ARTISTS.find((a) => foldName(a.name) === target);
  return exact || searchArtists(query, 1)[0];
}
