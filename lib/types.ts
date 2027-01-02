export interface Song {
  rank: number;
  title: string;
  totalStreams: number;
}

/**
 * One artist in data/artist-snapshot.json, built by
 * scripts/build-artist-snapshot.mjs so pages need no Kworb call.
 *
 * `error` is set when there is no Kworb page. Those pages
 * have no stats and are kept out of search results.
 */
export interface ArtistSnapshot {
  slug: string;
  name: string;
  spotifyId?: string;
  spotifyName?: string;
  exactMatch?: boolean;
  genres?: string[];
  topTen?: Song[];
  catalogueSize?: number;
  totalStreamsTopTen?: number;
  fetchedAt?: string;
  error?: string;
}
