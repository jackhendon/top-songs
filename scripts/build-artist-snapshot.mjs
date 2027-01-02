#!/usr/bin/env node
/**
 * Crawls Kworb once a week and writes everything the site needs, so neither
 * the artist pages nor the quiz make a live lookup:
 *
 *   data/artist-snapshot.json   one record per artist, for the pages
 *   public/songs/<slug>.json    the artist's full song list, for the quiz
 *   public/data-refresh.json    when the last full crawl finished
 *
 * Which artist each slug means comes from data/artist-details.json, kept by
 * hand. To add an artist, add them to data/artists.json and to that file with
 * the ID from their Kworb page address.
 *
 * Usage:
 *   node scripts/build-artist-snapshot.mjs                 # resume, skip done
 *   node scripts/build-artist-snapshot.mjs --limit 25      # smoke test
 *   node scripts/build-artist-snapshot.mjs --force         # re-fetch everything
 *   node scripts/build-artist-snapshot.mjs --only kygo,sza # named slugs
 *
 * Progress is flushed to disk continuously, so an interrupted run resumes
 * where it stopped rather than starting over.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseKworbSongs } from "../lib/kworb.mjs";

// import.meta.dirname needs Node 20.11+; this form works everywhere.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ARTISTS_PATH = path.join(ROOT, "data", "artists.json");
const SNAPSHOT_PATH = path.join(ROOT, "data", "artist-snapshot.json");
const DETAILS_PATH = path.join(ROOT, "data", "artist-details.json");
const SONGS_DIR = path.join(ROOT, "public", "songs");
const REFRESH_PATH = path.join(ROOT, "public", "data-refresh.json");

// Kworb has no API and no published rate limit, so keep the load low: a few
// requests at a time with a pause between each. A full run takes about half an
// hour.
const CONCURRENCY = Number(process.env.SNAPSHOT_CONCURRENCY || 3);
const DELAY_MS = Number(process.env.SNAPSHOT_DELAY_MS || 350);
const MAX_RETRIES = 4;
const FLUSH_EVERY = 25;

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const FORCE = flag("--force");
const LIMIT = value("--limit") ? Number(value("--limit")) : undefined;
const ONLY = value("--only")?.split(",").map((s) => s.trim());

// --- helpers ---

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Retries on 429 and 5xx, respecting Retry-After. Other errors are thrown. */
async function fetchWithRetry(url, options = {}, label = url) {
  let lastError;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(url, options);
      if (res.status === 429 || res.status >= 500) {
        const retryAfter = Number(res.headers.get("retry-after"));
        const wait = Number.isFinite(retryAfter) && retryAfter > 0
          ? retryAfter * 1000
          : Math.min(30_000, 1000 * 2 ** attempt);
        if (attempt === MAX_RETRIES) return res;
        console.warn(
          `  ${res.status} on ${label}; waiting ${Math.round(wait / 1000)}s (attempt ${attempt + 1}/${MAX_RETRIES})`,
        );
        await sleep(wait);
        continue;
      }
      return res;
    } catch (err) {
      lastError = err;
      if (attempt === MAX_RETRIES) throw err;
      await sleep(Math.min(30_000, 1000 * 2 ** attempt));
    }
  }
  throw lastError;
}

// --- Kworb ---

async function fetchSongs(spotifyId) {
  const res = await fetchWithRetry(
    `https://kworb.net/spotify/artist/${spotifyId}_songs.html`,
    { headers: { "User-Agent": "Mozilla/5.0 (compatible; TopSongsGame/1.0)" } },
    `kworb ${spotifyId}`,
  );
  if (res.status === 404) return { notFound: true, songs: [] };
  if (!res.ok) throw new Error(`Kworb ${res.status}`);

  const parsed = parseKworbSongs(await res.text());
  if (!parsed) throw new Error("no song table on Kworb page");

  const songs = parsed.map(({ title, totalStreams }) => ({
    title,
    totalStreams,
  }));
  return { notFound: false, songs };
}

// --- output ---

const songsPath = (slug) => path.join(SONGS_DIR, `${slug}.json`);

/** Three significant figures: 123,456,789 becomes 123,000,000. */
function roundStreams(n) {
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 2);
  return Math.round(n / unit) * unit;
}

/**
 * Writes the quiz's song list as [title, streams] pairs, most streamed first.
 *
 * Streams are exact for the top 10 and rounded below it. These files are
 * committed every week, and exact figures would change every line every time.
 */
function writeSongs(slug, songs) {
  const pairs = songs.map(({ title, totalStreams }, i) => [
    title,
    i < 10 ? totalStreams : roundStreams(totalStreams),
  ]);
  fs.writeFileSync(
    songsPath(slug),
    `[\n${pairs.map((p) => JSON.stringify(p)).join(",\n")}\n]\n`,
  );
}

async function buildRecord(artist, details) {
  const known = details[artist.slug];
  if (!known) {
    return { slug: artist.slug, name: artist.name, error: "no-artist-details" };
  }
  const identity = {
    slug: artist.slug,
    name: artist.name,
    spotifyId: known.spotifyId,
    spotifyName: known.spotifyName,
    exactMatch: known.exactMatch !== false,
    genres: known.genres ?? [],
  };

  const { notFound, songs } = await fetchSongs(known.spotifyId);
  if (notFound) {
    fs.rmSync(songsPath(artist.slug), { force: true });
    return { ...identity, error: "no-kworb-page" };
  }
  // A page with no songs is a broken response, not a real artist. Throwing
  // keeps last week's figures.
  if (!songs.length) throw new Error("no songs parsed");

  writeSongs(artist.slug, songs);
  const topTen = songs.slice(0, 10);
  return {
    ...identity,
    topTen: topTen.map((s, i) => ({
      rank: i + 1,
      title: s.title,
      totalStreams: s.totalStreams,
    })),
    catalogueSize: songs.length,
    totalStreamsTopTen: topTen.reduce((sum, s) => sum + s.totalStreams, 0),
    fetchedAt: new Date().toISOString(),
  };
}

// --- main ---

async function main() {
  const artists = JSON.parse(fs.readFileSync(ARTISTS_PATH, "utf8"));
  const details = JSON.parse(fs.readFileSync(DETAILS_PATH, "utf8"));
  fs.mkdirSync(SONGS_DIR, { recursive: true });

  // Always load the existing records. --force decides which artists are
  // fetched again, not which records are kept, so `--force --only kygo` does
  // not wipe the other artists.
  /** @type {Record<string, object>} */
  let snapshot = fs.existsSync(SNAPSHOT_PATH)
    ? JSON.parse(fs.readFileSync(SNAPSHOT_PATH, "utf8"))
    : {};
  if (Object.keys(snapshot).length) {
    console.log(`Holding ${Object.keys(snapshot).length} artists; ${FORCE ? "re-fetching all" : "resuming"}`);
  }

  let queue = artists.filter((a) => a.slug);
  if (ONLY) queue = queue.filter((a) => ONLY.includes(a.slug));
  // Retry earlier failures. They are usually temporary.
  if (!FORCE) queue = queue.filter((a) => !snapshot[a.slug] || snapshot[a.slug].error || !fs.existsSync(songsPath(a.slug)));
  if (LIMIT) queue = queue.slice(0, LIMIT);

  console.log(
    `Fetching ${queue.length} artists at concurrency ${CONCURRENCY}, ${DELAY_MS}ms apart\n`,
  );

  const started = Date.now();
  let done = 0;
  let failed = 0;
  let cursor = 0;

  const flush = () => {
    fs.writeFileSync(SNAPSHOT_PATH, JSON.stringify(snapshot, null, 0) + "\n");
  };

  async function worker(id) {
    // Stagger the workers so they do not all send at once.
    await sleep(id * DELAY_MS);

    while (cursor < queue.length) {
      const artist = queue[cursor++];
      try {
        const record = await buildRecord(artist, details);
        snapshot[artist.slug] = record;
        if (record.error) {
          failed++;
          console.log(`  [${++done}/${queue.length}] ${artist.name}: ${record.error}`);
        } else {
          done++;
          if (done % 50 === 0 || queue.length <= 25) {
            const rate = done / ((Date.now() - started) / 1000);
            const left = Math.round((queue.length - done) / Math.max(rate, 0.01));
            console.log(
              `  [${done}/${queue.length}] ${artist.name}, ${record.topTen.length} tracks, ${record.catalogueSize} in catalogue (~${Math.round(left / 60)}m left)`,
            );
          }
        }
      } catch (err) {
        failed++;
        done++;
        // Keep last week's figures, if there are any. check-snapshot-health.mjs
        // stops the run if this happened to many artists.
        snapshot[artist.slug] ??= {
          slug: artist.slug,
          name: artist.name,
          error: String(err.message || err),
        };
        console.warn(`  [${done}/${queue.length}] ${artist.name}: FAILED ${err.message}`);
      }

      if (done % FLUSH_EVERY === 0) flush();
      await sleep(DELAY_MS);
    }
  }

  await Promise.all(
    Array.from({ length: CONCURRENCY }, (_, i) => worker(i)),
  );
  flush();
  // Only a full crawl counts as a refresh. The site check reads this file to
  // see that new data is reaching the live site.
  if (FORCE && !ONLY && !LIMIT) {
    fs.writeFileSync(
      REFRESH_PATH,
      JSON.stringify({ refreshedAt: new Date().toISOString() }) + "\n",
    );
  }

  const records = Object.values(snapshot);
  const errors = records.filter((r) => r.error);
  const byReason = {};
  for (const r of errors) byReason[r.error] = (byReason[r.error] ?? 0) + 1;

  console.log(`\nDone in ${Math.round((Date.now() - started) / 1000)}s`);
  console.log(`  snapshot holds:  ${records.length} artists`);
  console.log(`  usable:          ${records.length - errors.length}`);
  console.log(`  unusable:        ${errors.length} (${failed} this run)`);
  for (const [reason, count] of Object.entries(byReason)) {
    console.log(`    ${reason}: ${count}`);
  }
  console.log(`  inexact matches: ${records.filter((r) => r.exactMatch === false).length}`);
  console.log(`  file size:       ${(fs.statSync(SNAPSHOT_PATH).size / 1e6).toFixed(2)} MB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
