import type { ArtistSnapshot, SnapshotTrack } from "./types";
import { ARTIST_BIOS } from "./artistBios";
import { formatFollowers, formatStreams, possessive } from "./format";

/**
 * Writes the text on each artist page.
 *
 * With about 3,000 generated pages, the risk is that they all read the same,
 * which Google can treat as spam. So the sentences use each artist's own
 * figures (stream totals, catalogue size, how far the top track is ahead of the
 * tenth), and the shape of those figures picks which sentence to use: one big
 * hit reads differently from ten even ones. A hash of the slug only breaks
 * ties.
 *
 * Everything comes from data we already hold. Nothing is made up.
 */

const ORDINALS = [
  "first", "second", "third", "fourth", "fifth",
  "sixth", "seventh", "eighth", "ninth", "tenth",
];

/**
 * Ten artists have fewer than ten tracks on Kworb, so the text cannot assume
 * "ten" or "tenth". Brendon Urie has five.
 */
function lastPlace(count: number): string {
  return ORDINALS[count - 1] ?? `number ${count}`;
}

/** A fixed number per slug, so each page picks the same sentences every build. */
function hash(key: string): number {
  // FNV-1a plus a final mixing step. A simpler `h * 31 + charCode` hash only
  // changed the low bits when a salt was added, so most pages ended up with
  // the same few combinations of sentences.
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return Math.abs(h | 0);
}

function pick<T>(options: T[], slug: string, salt = 0): T {
  // Hash the salt in rather than adding it afterwards. Adding it moved every
  // choice together, which left only three combinations across all pages.
  return options[hash(`${slug}#${salt}`) % options.length];
}

function listGenres(genres: string[], limit = 3): string {
  const items = genres.slice(0, limit);
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

// --- derived facts ---

export interface ArtistFacts {
  name: string;
  slug: string;
  topTen: SnapshotTrack[];
  biggest: SnapshotTrack;
  smallest: SnapshotTrack;
  totalTopTen: number;
  catalogueSize: number;
  followers: number | null;
  genres: string[];
  /** How many tracks we hold. Ten for all but a few artists. */
  trackCount: number;
  /** Streams of the biggest track divided by the smallest one we hold. */
  dominance: number;
  /** Share of the top-10 total held by the biggest hit. */
  leadShare: number;
  billionPlayCount: number;
}

export function deriveFacts(record: ArtistSnapshot): ArtistFacts | null {
  const topTen = record.topTen ?? [];
  if (!topTen.length) return null;

  const biggest = topTen[0];
  const smallest = topTen[topTen.length - 1];
  const totalTopTen =
    record.totalStreamsTopTen ??
    topTen.reduce((sum, t) => sum + t.totalStreams, 0);

  return {
    name: record.spotifyName || record.name,
    slug: record.slug,
    topTen,
    biggest,
    smallest,
    totalTopTen,
    trackCount: topTen.length,
    catalogueSize: record.catalogueSize ?? topTen.length,
    followers: record.followers ?? null,
    genres: record.genres ?? [],
    dominance: smallest.totalStreams
      ? biggest.totalStreams / smallest.totalStreams
      : 1,
    leadShare: totalTopTen ? biggest.totalStreams / totalTopTen : 0,
    billionPlayCount: topTen.filter((t) => t.totalStreams >= 1_000_000_000)
      .length,
  };
}

// --- "About" ---

export function aboutParagraph(facts: ArtistFacts): string {
  const { name, slug, genres, followers, catalogueSize, trackCount } = facts;
  const many = trackCount === 10 ? "ten" : `${trackCount}`;
  const hand = ARTIST_BIOS[slug];

  // About 180 artists have a hand-written line. Use it when there is one.
  if (hand) return hand;

  const genreText = listGenres(genres);
  const sentences: string[] = [];

  if (genreText) {
    sentences.push(
      pick(
        [
          `${name} records ${genreText}, and the Spotify numbers below show which of those tracks listeners keep coming back to.`,
          `Filed by Spotify under ${genreText}, ${name} has a catalogue deep enough to make the top ${many} hard to call.`,
          `${name} works in ${genreText}. The ${many} most-streamed tracks are not always the ones you would name from memory.`,
        ],
        slug,
      ),
    );
  } else {
    sentences.push(
      pick(
        [
          `${name} has a streaming catalogue big enough that naming the ${many} most-played tracks is harder than it sounds.`,
          `Spotify lists no genre tags for ${name}, so the streaming figures are the best guide to which songs caught on.`,
          `The ${many} biggest ${name} tracks on Spotify are decided by streaming figures alone, which is not the same as the best known.`,
        ],
        slug,
      ),
    );
  }

  if (catalogueSize >= 200) {
    sentences.push(
      `With ${catalogueSize.toLocaleString("en-GB")} tracks tracked on Spotify, there is a lot of catalogue to sort through before the top ${many} falls out.`,
    );
  } else if (catalogueSize >= 40) {
    sentences.push(
      `${catalogueSize} tracks are tracked in total, so the top ${many} is a good share of everything released.`,
    );
  } else {
    sentences.push(
      `Only ${catalogueSize} tracks are tracked on Spotify, which makes the top ${many} a large share of the whole catalogue.`,
    );
  }

  if (followers) {
    sentences.push(
      `${formatFollowers(followers)} people follow ${name} on Spotify.`,
    );
  }

  return sentences.join(" ");
}

// --- "on Spotify" stats prose ---

/**
 * The stats paragraph shown on the page.
 *
 * It names no tracks, because the track titles are the quiz answers. Those stay
 * in the collapsed <details> block. The numbers alone are enough to make each
 * paragraph different and to hint at how hard the round is.
 */
export function statsParagraph(facts: ArtistFacts): string {
  const {
    name,
    slug,
    biggest,
    smallest,
    totalTopTen,
    dominance,
    leadShare,
    billionPlayCount,
    catalogueSize,
    trackCount,
  } = facts;

  const many = trackCount === 10 ? "ten" : `${trackCount}`;
  const last = lastPlace(trackCount);

  const sentences: string[] = [];

  sentences.push(
    pick(
      [
        `${possessive(name)} ${many} most-streamed tracks have been played ${formatStreams(totalTopTen)} times between them on Spotify.`,
        `Together, the ${many} biggest ${name} tracks account for ${formatStreams(totalTopTen)} Spotify streams.`,
        `Add up ${possessive(name)} top ${many} and you get ${formatStreams(totalTopTen)} plays on Spotify.`,
        `${formatStreams(totalTopTen)} Spotify streams sit across ${possessive(name)} ${many} biggest tracks.`,
      ],
      slug,
    ),
  );

  sentences.push(
    pick(
      [
        `The biggest single track among them has ${formatStreams(biggest.totalStreams)} streams on its own.`,
        `Number one alone accounts for ${formatStreams(biggest.totalStreams)} of those plays.`,
        `The leading track has passed ${formatStreams(biggest.totalStreams)} streams.`,
      ],
      slug,
      1,
    ),
  );

  // Thresholds come from the real data. For the median artist the top track has
  // about 5x the streams of the tenth, so a single ">= 5" branch would give
  // half of all pages the same words.
  const gapPhrasings: string[] =
    dominance >= 20
      ? [
          `The gap at the top is enormous: around ${Math.round(dominance)} times between first and ${last}, and the leading track takes ${Math.min(99, Math.round(leadShare * 100))}% of the whole list by itself. Expect one obvious answer and some much harder ones.`,
          `One track is far ahead, with roughly ${Math.round(dominance)} times the streams of ${last} place.`,
          `One track dominates completely, taking ${Math.min(99, Math.round(leadShare * 100))}% of the list's plays on its own.`,
        ]
      : dominance >= 10
        ? [
            `The drop-off is steep: about ${Math.round(dominance)}x separates first from ${last}.`,
            `Streams thin out fast below the top few, with ${last} place on a small fraction of the leader's total.`,
            `First place sits well clear, on about ${Math.round(dominance)} times the plays of ${last}.`,
          ]
        : dominance >= 5
          ? [
              `There is a real gap between first and ${last} here, roughly ${Math.round(dominance)}x.`,
              `The leader takes ${Math.min(99, Math.round(leadShare * 100))}% of the list's streams, so the top is easier to call than the bottom.`,
              `First outstreams ${last} by about ${Math.round(dominance)} to one.`,
            ]
          : dominance >= 2.5
            ? [
                `First to ${last} spans only about ${dominance.toFixed(1)}x, so the back half of the list is close.`,
                `The leader is ahead but not runaway, on around ${dominance.toFixed(1)} times the plays of ${last}.`,
                `A ${dominance.toFixed(1)}x spread from first to ${last} makes the ordering harder than the names.`,
              ]
            : [
                `The list is unusually flat. Just ${dominance.toFixed(1)}x separates first from ${last}, so there is no obvious track to guess first.`,
                `These ${many} are tightly packed, with only ${dominance.toFixed(1)}x between the biggest and the smallest.`,
                `Nothing dominates: the spread across the ${many} is only ${dominance.toFixed(1)}x, so any of them could be the one you miss.`,
              ];

  sentences.push(pick(gapPhrasings, slug, 2));

  // Nearly half of all artists have no billion-stream track, so that case has
  // its own sentences, scaled to the actual numbers.
  if (billionPlayCount === 10) {
    sentences.push(
      pick(
        [
          `All ${many} have passed a billion streams.`,
          `Every one of them has cleared a billion streams, which only a handful of artists manage.`,
        ],
        slug,
        3,
      ),
    );
  } else if (billionPlayCount >= 5) {
    sentences.push(
      pick(
        [
          `${billionPlayCount} of the ${many} have passed a billion streams each.`,
          `A billion streams is the norm rather than the exception here, and ${billionPlayCount} of them have cleared it.`,
        ],
        slug,
        3,
      ),
    );
  } else if (billionPlayCount > 0) {
    sentences.push(
      billionPlayCount === 1
        ? `One track has passed a billion streams; the rest sit below it.`
        : `${billionPlayCount} of the ${many} have passed a billion streams.`,
    );
  } else if (biggest.totalStreams >= 500_000_000) {
    sentences.push(
      pick(
        [
          `None has reached a billion streams yet, though the leader is well on the way.`,
          `The billion mark is still ahead of ${name}, but not by much.`,
        ],
        slug,
        3,
      ),
    );
  } else if (biggest.totalStreams >= 50_000_000) {
    sentences.push(
      `These are solid numbers rather than huge ones, which tends to make the order harder to guess.`,
    );
  } else {
    sentences.push(
      `The numbers here are modest by Spotify's standards, so the ranking is closer than it looks.`,
    );
  }

  sentences.push(
    `Last place on the list comes in at ${formatStreams(smallest.totalStreams)} streams, out of ${catalogueSize.toLocaleString("en-GB")} ${catalogueSize === 1 ? "track" : "tracks"} tracked in total. That is the line you need to find to complete it.`,
  );

  return sentences.join(" ");
}

// --- FAQ ---

export interface FaqEntry {
  question: string;
  answer: string;
  /**
   * True when the answer names a track, which gives away a quiz answer. The
   * page puts these in a collapsed <details> block, so search engines can read
   * them but players do not see them on load.
   */
  spoiler?: boolean;
}

export function buildFaq(facts: ArtistFacts): FaqEntry[] {
  const { name, biggest, topTen, totalTopTen, catalogueSize, followers, trackCount } =
    facts;
  const many = trackCount === 10 ? "ten" : `${trackCount}`;

  const entries: FaqEntry[] = [
    {
      question: `What is ${possessive(name)} most streamed song on Spotify?`,
      answer: `"${biggest.title}" is ${possessive(name)} most-streamed song on Spotify, with ${formatStreams(biggest.totalStreams)} streams.`,
      spoiler: true,
    },
    {
      question: trackCount === 10
        ? `What are ${possessive(name)} top 10 songs on Spotify?`
        : `What are ${possessive(name)} most streamed songs on Spotify?`,
      answer: `Ranked by total Spotify streams, they are ${topTen
        .map((t, i) => `${i + 1}. ${t.title}`)
        .join(", ")}.`,
      spoiler: true,
    },
    {
      question: `How many streams does ${name} have on Spotify?`,
      answer: `${possessive(name)} ${many} most-streamed tracks have ${formatStreams(totalTopTen)} plays between them. Spotify tracks ${catalogueSize.toLocaleString("en-GB")} ${catalogueSize === 1 ? "song" : "songs"} in total, so the full career figure is higher.`,
    },
  ];

  if (followers) {
    entries.push({
      question: `How many followers does ${name} have on Spotify?`,
      answer: `${name} has ${followers.toLocaleString("en-GB")} followers on Spotify.`,
    });
  }

  entries.push({
    question: `Where does this ${name} streaming data come from?`,
    answer: `Stream counts come from Kworb.net, which aggregates public Spotify chart data. Artist details and follower counts come from the Spotify API. Figures are refreshed periodically, so they lag live Spotify counts slightly.`,
  });

  return entries;
}
