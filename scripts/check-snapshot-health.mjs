#!/usr/bin/env node
/**
 * Stops a bad crawl from being deployed.
 *
 * The weekly refresh replaces data/artist-snapshot.json and deploys it. If
 * Kworb fails, the crawl keeps last week's figures for the artists it could not
 * fetch and still finishes, so without this check a failed crawl would look
 * like a good one.
 *
 * It compares the new snapshot with the committed one. A refresh should change
 * stream counts, not lose artists.
 *
 * Usage: node scripts/check-snapshot-health.mjs <previous.json> <current.json>
 * Exits non-zero if the new snapshot looks materially worse.
 */

import fs from "node:fs";

// More than 2% of artists lost, or left with old figures, means the crawl
// failed. Kworb does not drop 60 artists in a week, but a partial outage can.
const MAX_USABLE_LOSS_RATIO = 0.02;

const [, , previousPath, currentPath] = process.argv;

if (!previousPath || !currentPath) {
  console.error(
    "Usage: node scripts/check-snapshot-health.mjs <previous.json> <current.json>",
  );
  process.exit(2);
}

function usableCount(snapshot) {
  return Object.values(snapshot).filter(
    (a) => !a.error && a.exactMatch !== false && a.topTen?.length,
  ).length;
}

if (!fs.existsSync(previousPath)) {
  console.log("No previous snapshot to compare against; skipping health check.");
  process.exit(0);
}

const previous = JSON.parse(fs.readFileSync(previousPath, "utf8"));
const current = JSON.parse(fs.readFileSync(currentPath, "utf8"));

const before = usableCount(previous);
const after = usableCount(current);
const lost = before - after;
const ratio = before === 0 ? 0 : lost / before;

console.log(`  usable artists before: ${before}`);
console.log(`  usable artists after:  ${after}`);
console.log(`  change:                ${lost > 0 ? `-${lost}` : `+${-lost}`}`);

if (ratio > MAX_USABLE_LOSS_RATIO) {
  console.error(
    `\nFAIL: lost ${lost} usable artists (${(ratio * 100).toFixed(1)}%), above the ` +
      `${MAX_USABLE_LOSS_RATIO * 100}% tolerance. This looks like a failed crawl rather ` +
      `than a real catalogue change, so the snapshot will not be committed.`,
  );
  process.exit(1);
}

const stale = Object.keys(current).filter(
  (slug) =>
    !current[slug].error &&
    current[slug].fetchedAt === previous[slug]?.fetchedAt,
).length;

console.log(`  artists not refreshed: ${stale}`);

if (after > 0 && stale / after > MAX_USABLE_LOSS_RATIO) {
  console.error(
    `\nFAIL: ${stale} artists could not be fetched and still have old figures, ` +
      `above the ${MAX_USABLE_LOSS_RATIO * 100}% tolerance.`,
  );
  process.exit(1);
}

// If nothing changed at all, the crawl did not really run.
const changedStreams = Object.keys(current).filter((slug) => {
  const a = previous[slug]?.topTen?.[0]?.totalStreams;
  const b = current[slug]?.topTen?.[0]?.totalStreams;
  return a !== undefined && b !== undefined && a !== b;
}).length;

console.log(`  artists whose top track moved: ${changedStreams}`);

if (after > 0 && changedStreams === 0) {
  console.error(
    "\nFAIL: not one artist's stream count changed. The crawl almost certainly " +
      "served cached or empty responses rather than fetching.",
  );
  process.exit(1);
}

console.log("\nPASS: snapshot looks healthy.");
