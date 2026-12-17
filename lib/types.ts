export interface Song {
  rank: number;
  title: string;
  totalStreams: number;
  dailyStreams: number;
}

export interface ArtistData {
  artistName: string;
  artistId: string;
  imageUrl?: string;
  songs: Song[];
  topTen: Song[];
}

/** One track in an artist's stored top 10. */
export interface SnapshotTrack {
  rank: number;
  title: string;
  totalStreams: number;
}

/**
 * One artist in data/artist-snapshot.json, built by
 * scripts/build-artist-snapshot.mjs so pages need no Spotify or Kworb call.
 *
 * `error` is set when there was no Spotify match or no Kworb page. Those pages
 * have no stats and are kept out of search results.
 */
export interface ArtistSnapshot {
  slug: string;
  name: string;
  spotifyId?: string;
  spotifyName?: string;
  exactMatch?: boolean;
  imageUrl?: string | null;
  genres?: string[];
  followers?: number | null;
  topTen?: SnapshotTrack[];
  catalogueSize?: number;
  totalStreamsTopTen?: number;
  fetchedAt?: string;
  error?: string;
}
