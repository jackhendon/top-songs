#!/usr/bin/env node
/**
 * Builds data/related-artists.json, mapping each slug to 12 related slugs.
 *
 * Done ahead of time because comparing every artist with every other one is
 * about 8.7 million comparisons, too many for each build.
 *
 * Related links are how search engines find most artist pages. Linking only to
 * a fixed list of popular artists left about 2,800 pages reachable only from
 * the directory.
 *
 * Scoring, most important first:
 *   1. Shared genres. Only about 65% of artists have any, so this
 *      cannot be the only signal.
 *   2. Similar top 10 stream totals, on a log scale, so Taylor Swift is not linked
 *      to an artist with 300 plays just because the genres match.
 *   3. Similar catalogue size, as a weak tiebreaker.
 *
 * Every artist then gets at least one link pointing to it.
 *
 * Run it by hand after changing the artist list. Genres do not change from
 * week to week, so the weekly refresh does not.
 *
 * Usage: node scripts/build-related-artists.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SNAPSHOT_PATH = path.join(ROOT, "data", "artist-snapshot.json");
const TAGS_PATH = path.join(ROOT, "data", "artist-tags.json");
const OUT_PATH = path.join(ROOT, "data", "related-artists.json");

const LINKS_PER_ARTIST = 12;

const snapshot = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, "utf8"));

// Hand-picked genres for about 200 artists. Spotify has no genres for 71 of
// them, including Taylor Swift, The Weeknd, Coldplay and Billie Eilish, so
// without these they would be matched on stream totals alone.
const curatedTags = fs.existsSync(TAGS_PATH)
  ? JSON.parse(fs.readFileSync(TAGS_PATH, "utf8"))
  : {};

// Only artists with a real page. Must match hasStats() in
// lib/artistSnapshot.ts, so we never link to a page that search engines are
// told to ignore.
const artists = Object.values(snapshot)
  .filter((a) => !a.error && a.exactMatch !== false && a.topTen?.length && a.slug)
  .map((a) => {
    const curated = curatedTags[a.slug];
    return {
      slug: a.slug,
      name: a.spotifyName || a.name,
      genres: new Set([...(a.genres ?? []), ...(curated?.genre ?? [])]),
      eras: new Set(curated?.era ?? []),
      catalogueSize: a.catalogueSize ?? 0,
      logStreams: Math.log10(Math.max(a.totalStreamsTopTen ?? 0, 1)),
      logCatalogue: Math.log10(Math.max(a.catalogueSize ?? 0, 1)),
    };
  });

console.log(`Scoring ${artists.length} artists`);

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let shared = 0;
  for (const g of a) if (b.has(g)) shared++;
  return shared / (a.size + b.size - shared);
}

function score(a, b) {
  const genre = jaccard(a.genres, b.genres);
  const era = jaccard(a.eras, b.eras);

  // Both on a log scale: ten times apart scores about 0.
  const popularity = Math.max(
    0,
    1 - Math.abs(a.logStreams - b.logStreams),
  );
  const depth = Math.max(0, 1 - Math.abs(a.logCatalogue - b.logCatalogue));

  // Genre counts most when there is one. When neither artist has genres,
  // streams and catalogue size make up the whole score.
  return genre * 10 + era * 2 + popularity * 3 + depth;
}

const related = {};
let noGenreCount = 0;
let rescued = 0;

for (const a of artists) {
  if (!a.genres.size) noGenreCount++;
  if (!(snapshot[a.slug].genres ?? []).length && a.genres.size) rescued++;

  const ranked = [];
  for (const b of artists) {
    if (b.slug === a.slug) continue;
    ranked.push({ slug: b.slug, s: score(a, b) });
  }
  ranked.sort((x, y) => y.s - x.s || (x.slug < y.slug ? -1 : 1));
  related[a.slug] = ranked.slice(0, LINKS_PER_ARTIST).map((r) => r.slug);
}

// Give every artist at least one link pointing to it.
//
// Lists hold exactly LINKS_PER_ARTIST, because the page shows no more than
// that. An artist with no links pointing to it replaces the weakest link of
// its best match.
const inboundCount = new Map(artists.map((a) => [a.slug, 0]));
for (const targets of Object.values(related)) {
  for (const t of targets) inboundCount.set(t, (inboundCount.get(t) ?? 0) + 1);
}

let placed = 0;
for (const a of artists) {
  if ((inboundCount.get(a.slug) ?? 0) > 0) continue;

  // Go through this artist's matches, best first, and take the weakest link of
  // the first one that can lose it without being left with no links itself.
  for (const partner of related[a.slug]) {
    const list = related[partner];
    if (!list?.length) continue;
    const dropped = list[list.length - 1];
    if ((inboundCount.get(dropped) ?? 0) <= 1) continue;

    list[list.length - 1] = a.slug;
    inboundCount.set(dropped, inboundCount.get(dropped) - 1);
    inboundCount.set(a.slug, (inboundCount.get(a.slug) ?? 0) + 1);
    placed++;
    break;
  }
}

fs.writeFileSync(OUT_PATH, JSON.stringify(related, null, 0) + "\n");

// How many artists have at least one link pointing to them?
const inbound = new Set();
for (const targets of Object.values(related)) {
  for (const t of targets.slice(0, LINKS_PER_ARTIST)) inbound.add(t);
}

const overLength = Object.values(related).filter(
  (l) => l.length > LINKS_PER_ARTIST,
).length;
if (overLength) {
  throw new Error(
    `${overLength} lists exceed ${LINKS_PER_ARTIST} entries; the page renders only the first ${LINKS_PER_ARTIST}, so the rest would be silently dropped.`,
  );
}

console.log(`  artists with no genre tags: ${noGenreCount} (scored on popularity and depth)`);
console.log(`  rescued by curated tags:    ${rescued}`);
console.log(`  orphans given an inbound link: ${placed}`);
console.log(`  artists with inbound links: ${inbound.size} / ${artists.length}`);
console.log(`  orphans (directory only):   ${artists.length - inbound.size}`);
console.log(`  file size:                  ${(fs.statSync(OUT_PATH).size / 1e6).toFixed(2)} MB`);
