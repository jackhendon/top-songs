import type { Song } from "./types";

/** public/songs/<slug>.json: [title, streams] pairs, most streamed first. */
type SongFile = [title: string, totalStreams: number][];

/**
 * The artist's full song list, from the file the weekly refresh writes. It is
 * a static file, so the quiz needs no server code and no outside service.
 */
export async function fetchSongs(slug: string): Promise<Song[]> {
  const response = await fetch(`/songs/${slug}.json`);
  if (response.status === 404) {
    throw new Error("We don't have song figures for this artist yet.");
  }
  if (!response.ok) {
    throw new Error("The songs didn't load. Please try again.");
  }
  const file: SongFile = await response.json();
  return file.map(([title, totalStreams], index) => ({
    rank: index + 1,
    title,
    totalStreams,
  }));
}
