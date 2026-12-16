import { INDEXABLE_SLUGS, getArtistSnapshot } from "./artistSnapshot";

/**
 * Genre hub pages, built from the Spotify genre tags already in
 * data/artist-snapshot.json.
 *
 * Why these exist: the directory was the only crawl path to most artist pages,
 * and it is an alphabetical list with no reason for anyone to land on it. A
 * genre page answers a real query ("biggest corridos tumbados artists on
 * Spotify", "most streamed k-pop artists") with data nobody else lists this
 * way, and gives every artist a second, topical way in.
 *
 * Only tags with enough artists get a page. A three-artist page is thin
 * content, and thin pages are what Search Console already flags as soft 404s.
 */

/** A tag needs at least this many indexable artists to earn a page. */
export const MIN_GENRE_ARTISTS = 8;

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

export function genreLabel(tag: string): string {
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

export function genreSlug(tag: string): string {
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
  // Two directory slugs can resolve to the same Spotify artist; list each once.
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
    // Two tags folding to one slug would make one page silently shadow the
    // other. Keep the bigger one and skip the rest rather than throwing: the
    // weekly data refresh deploys unattended, and a new tag should not be able
    // to fail that build.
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
 * Other genres that share the most artists with this one, so a reader on
 * "corridos tumbados" is offered "sierreño" rather than an arbitrary list.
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
