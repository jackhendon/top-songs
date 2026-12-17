import { INDEXABLE_SLUGS, getArtistSnapshot } from "./artistSnapshot";

/**
 * Genre pages, built from the Spotify genre tags in data/artist-snapshot.json.
 *
 * They answer searches like "most streamed k-pop artists", and give search
 * engines a second way to reach artist pages besides the A to Z directory.
 *
 * Only genres with enough artists get a page. Google treats very short pages
 * as soft 404s.
 */

/** A genre needs at least this many indexed artists to get a page. */
const MIN_GENRE_ARTISTS = 8;

export interface GenreArtist {
  slug: string;
  name: string;
  followers: number | null;
  totalTopTen: number;
  biggestStreams: number;
  imageUrl: string | null;
}

export interface Genre {
  slug: string;
  /** The tag exactly as Spotify spells it, e.g. "música mexicana". */
  tag: string;
  /** Display form, e.g. "Música Mexicana", "R&B", "K-Pop". */
  label: string;
  /** Ranked by top-10 total streams, biggest first. */
  artists: GenreArtist[];
  totalStreams: number;
}

const UPPER = new Set(["r&b", "edm", "mpb", "uk", "us", "dj", "opm", "ccm", "aor"]);
/** Joining words that stay lower case mid-name, as in "Rock en Español". */
const LOWER = new Set(["en", "de", "del", "y", "and", "of"]);

function genreLabel(tag: string): string {
  return tag
    .split(" ")
    .map((word, i) => {
      if (UPPER.has(word)) return word.toUpperCase();
      if (i > 0 && LOWER.has(word)) return word;
      return word
        .split("-")
        .map((part) =>
          UPPER.has(part)
            ? part.toUpperCase()
            : part.charAt(0).toUpperCase() + part.slice(1),
        )
        .join("-");
    })
    .join(" ");
}

function genreSlug(tag: string): string {
  return tag
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function build(): Map<string, Genre> {
  const byTag = new Map<string, GenreArtist[]>();
  // Two slugs can point to the same Spotify artist. List each artist once.
  const seen = new Map<string, Set<string>>();

  for (const slug of INDEXABLE_SLUGS) {
    const record = getArtistSnapshot(slug);
    if (!record?.topTen?.length) continue;
    const identity = record.spotifyId ?? slug;
    const total =
      record.totalStreamsTopTen ??
      record.topTen.reduce((sum, t) => sum + t.totalStreams, 0);

    for (const tag of record.genres ?? []) {
      const ids = seen.get(tag) ?? new Set<string>();
      if (ids.has(identity)) continue;
      ids.add(identity);
      seen.set(tag, ids);

      const list = byTag.get(tag) ?? [];
      list.push({
        slug,
        name: record.spotifyName || record.name,
        followers: record.followers ?? null,
        totalTopTen: total,
        biggestStreams: record.topTen[0].totalStreams,
        imageUrl: record.imageUrl ?? null,
      });
      byTag.set(tag, list);
    }
  }

  const genres = new Map<string, Genre>();
  for (const [tag, artists] of byTag) {
    if (artists.length < MIN_GENRE_ARTISTS) continue;
    const slug = genreSlug(tag);
    if (!slug) continue;
    // If two genres give the same slug, keep the bigger one. Do not throw: the
    // weekly data refresh deploys with nobody watching, and a new genre should
    // not break it.
    const existing = genres.get(slug);
    if (existing && existing.artists.length >= artists.length) continue;
    artists.sort((a, b) => b.totalTopTen - a.totalTopTen);
    genres.set(slug, {
      slug,
      tag,
      label: genreLabel(tag),
      artists,
      totalStreams: artists.reduce((sum, a) => sum + a.totalTopTen, 0),
    });
  }
  return genres;
}

const GENRES = build();

/** Tag -> slug, only for tags that have a page. */
const SLUG_BY_TAG = new Map(
  [...GENRES.values()].map((genre) => [genre.tag, genre.slug]),
);

/** Every genre with a page, biggest (by artist count) first. */
export const ALL_GENRES: Genre[] = [...GENRES.values()].sort(
  (a, b) => b.artists.length - a.artists.length || a.label.localeCompare(b.label),
);

export function getGenre(slug: string): Genre | undefined {
  return GENRES.get(slug);
}

/** Genre pages for an artist's tags, skipping tags too small for a page. */
export function genreLinksForTags(
  tags: string[],
): { slug: string; label: string }[] {
  const out: { slug: string; label: string }[] = [];
  for (const tag of tags) {
    const slug = SLUG_BY_TAG.get(tag);
    if (slug) out.push({ slug, label: GENRES.get(slug)!.label });
  }
  return out;
}

/**
 * The genres that share the most artists with this one. For example,
 * "corridos tumbados" links to "sierreño".
 */
export function relatedGenres(genre: Genre, limit = 8): Genre[] {
  const members = new Set(genre.artists.map((a) => a.slug));
  const scores: { genre: Genre; overlap: number }[] = [];
  for (const other of GENRES.values()) {
    if (other.slug === genre.slug) continue;
    let overlap = 0;
    for (const a of other.artists) if (members.has(a.slug)) overlap++;
    if (overlap > 0) scores.push({ genre: other, overlap });
  }
  return scores
    .sort(
      (a, b) =>
        b.overlap - a.overlap || b.genre.artists.length - a.genre.artists.length,
    )
    .slice(0, limit)
    .map((s) => s.genre);
}
