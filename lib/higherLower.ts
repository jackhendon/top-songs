import detailsJson from "@/data/artist-details.json";
import scenesJson from "@/data/artist-scenes.json";
import { getArtistSnapshot, INDEXABLE_SLUGS } from "./artistSnapshot";

/**
 * Higher or Lower: does the next track have more Spotify streams than this one?
 *
 * The artist quiz needs you to know an artist. About half of players score
 * 10/10 and about one in eight score zero, with few in between. Comparing two
 * numbers needs no recall, so everyone gets a score.
 *
 * Three rules keep the questions fair, each checked against the real data:
 *
 * 1. The two tracks must be between 1.2 and 3 times apart. Only 55% of random
 *    pairs are; the rest are near-ties or blowouts. Filtering lifts it to 80%.
 * 2. Tracks must be ones people know. A stream floor alone still let in pairs
 *    like "Morad - Sigue" against "Tainy - Adicto", so the artist must
 *    also be marked wellKnown in data/artist-details.json. Those are the
 *    artists with a big following, and the list is kept by hand.
 * 3. A run stays inside one music scene. Even with both floors, 39% of pairs
 *    mixed scenes, such as Arctic Monkeys against Bad Bunny, which is a guess
 *    for most players whichever side they know. Scenes are in
 *    data/artist-scenes.json so they can be corrected by hand.
 */

const MIN_STREAMS = 300_000_000;

/** The scene used by the daily and by an unlimited run that asks for nothing else. */
const DEFAULT_SCENE = "anglo";

const DETAILS = detailsJson as unknown as Record<
  string,
  { wellKnown?: boolean }
>;

const SCENES = scenesJson as unknown as {
  genreScenes: Record<string, string>;
  artistScenes: Record<string, string>;
};

/**
 * An artist override wins, then the first genre with a mapping, then anglo.
 *
 * Genres must match exactly, not as substrings: "folk-pop" contains "k-pop".
 */
function artistScene(slug: string, genres: string[]): string {
  const override = SCENES.artistScenes[slug];
  if (override) return override;

  for (const genre of genres) {
    const mapped = SCENES.genreScenes[genre];
    if (mapped) return mapped;
  }
  return DEFAULT_SCENE;
}

/** How far apart two tracks can be. Closer is a coin flip; further is too easy. */
const MIN_RATIO = 1.2;
const MAX_RATIO = 3;

export interface HLTrack {
  title: string;
  artist: string;
  artistSlug: string;
  streams: number;
  scene: string;
}

/**
 * The smallest scene worth offering, so returning players do not keep seeing
 * the same songs. Over 30 days of dailies, a 578-track scene repeated 0.6 of
 * yesterday's 16 tracks, a 122-track scene repeated 2.3, and a 56-track scene
 * repeated 5.3. At 300, a run is about 5% of the pool and repeats about one.
 */
const MIN_PLAYABLE_SCENE_TRACKS = 300;

/** Built once from the snapshot, then cached. */
let allPools: Map<string, HLTrack[]> | null = null;

function buildAllPools(): Map<string, HLTrack[]> {
  if (allPools) return allPools;

  const pools = new Map<string, HLTrack[]>();
  for (const slug of INDEXABLE_SLUGS) {
    const record = getArtistSnapshot(slug);
    if (!record?.topTen) continue;
    if (!DETAILS[slug]?.wellKnown) continue;

    const artistsScene = artistScene(slug, record.genres ?? []);
    // "excluded" keeps an artist out entirely, for example a duplicate entry.
    if (artistsScene === "excluded") continue;

    for (const track of record.topTen) {
      if (track.totalStreams < MIN_STREAMS) continue;
      const bucket = pools.get(artistsScene) ?? [];
      bucket.push({
        title: track.title,
        artist: record.spotifyName || record.name,
        artistSlug: slug,
        streams: track.totalStreams,
        scene: artistsScene,
      });
      pools.set(artistsScene, bucket);
    }
  }

  // Sorted by streams so finding tracks in the ratio band is a binary search.
  for (const bucket of pools.values()) bucket.sort((a, b) => a.streams - b.streams);

  allPools = pools;
  return pools;
}

/** Every usable track in one scene. Empty for an unknown scene. */
export function getPool(scene: string = DEFAULT_SCENE): HLTrack[] {
  return buildAllPools().get(scene) ?? [];
}

function isPlayableScene(scene: string): boolean {
  return getPool(scene).length >= MIN_PLAYABLE_SCENE_TRACKS;
}

/**
 * mulberry32, a seeded random number generator. The same seed gives the same
 * chain, so everyone gets the same daily.
 */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Index of the first track with at least `streams`, via binary search. */
function lowerBound(sorted: HLTrack[], streams: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid].streams < streams) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Builds a chain where each pair of neighbours is within the ratio band.
 *
 * The same artist never appears twice in a row. Comparing two songs by one
 * artist is an easier question, and it feels repetitive.
 */
export function buildChain(
  seed: string,
  length: number,
  scene: string = DEFAULT_SCENE,
): HLTrack[] {
  // A scene that is too small, or unknown, falls back to the default.
  // The scene can come from user input.
  const chosen = isPlayableScene(scene) ? scene : DEFAULT_SCENE;
  const all = getPool(chosen);
  if (all.length < length + 1) return [];

  const random = rng(hashSeed(seed));
  const chain: HLTrack[] = [];
  const used = new Set<string>();

  const key = (t: HLTrack) => `${t.artistSlug}::${t.title}`;

  let current = all[Math.floor(random() * all.length)];
  chain.push(current);
  used.add(key(current));

  while (chain.length < length + 1) {
    // Candidates are tracks within the band, above or below the current one.
    const lowFloor = lowerBound(all, Math.ceil(current.streams / MAX_RATIO));
    const lowCeil = lowerBound(all, Math.ceil(current.streams / MIN_RATIO));
    const highFloor = lowerBound(all, Math.ceil(current.streams * MIN_RATIO));
    const highCeil = lowerBound(all, Math.ceil(current.streams * MAX_RATIO));

    const candidates: HLTrack[] = [];
    for (let i = lowFloor; i < lowCeil; i++) candidates.push(all[i]);
    for (let i = highFloor; i < highCeil; i++) candidates.push(all[i]);

    const usable = candidates.filter(
      (t) => !used.has(key(t)) && t.artistSlug !== current.artistSlug,
    );

    // Nothing in the band. Jump to any unused track rather than widen the
    // band and ask a bad question.
    const next =
      usable.length > 0
        ? usable[Math.floor(random() * usable.length)]
        : all.filter((t) => !used.has(key(t)))[
            Math.floor(random() * (all.length - used.size))
          ];

    if (!next) break;

    chain.push(next);
    used.add(key(next));
    current = next;
  }

  return chain;
}
