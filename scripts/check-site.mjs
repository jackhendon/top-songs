#!/usr/bin/env node
/**
 * Checks that the live site works: each kind of page loads, a quiz has its
 * songs, and the newest data has been deployed. A failed check is tried three
 * times, a minute apart, so a brief blip is not reported.
 *
 * Usage: node scripts/check-site.mjs [baseUrl]
 */

import fs from "node:fs";

const baseUrl = process.argv[2] ?? "https://www.topsongs.io";
const ATTEMPTS = 3;
const WAIT_MS = Number(process.env.CHECK_WAIT_MS ?? 60_000);
// How long a deploy may take to go live after new data is committed.
const DEPLOY_GRACE_MS = 6 * 60 * 60 * 1000;

async function get(path) {
  const res = await fetch(baseUrl + path, {
    headers: { "User-Agent": "TopSongsSiteCheck/1.0" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}

async function pageHas(path, text) {
  const html = await (await get(path)).text();
  if (!html.includes(text)) throw new Error(`loaded without "${text}"`);
}

const checks = {
  "Home page": () => pageHas("/", "Choose a musician or group"),
  "Artist page": () => pageHas("/artist/drake", "Drake"),
  "Quiz songs": async () => {
    const songs = await (await get("/songs/drake.json")).json();
    if (!(songs.length >= 10)) throw new Error(`only ${songs.length} songs`);
  },
  "Daily challenge": () => pageHas("/daily", "Daily"),
  "Higher or Lower": async () => {
    const { chain } = await (await get("/api/higher-lower")).json();
    if (!(chain?.length >= 5)) throw new Error("no songs returned");
  },
  "Newest data is live": async () => {
    const committed = JSON.parse(
      fs.readFileSync(new URL("../public/data-refresh.json", import.meta.url), "utf8"),
    ).refreshedAt;
    const live = (await (await get("/data-refresh.json")).json()).refreshedAt;
    const age = Date.now() - Date.parse(committed);
    if (Date.parse(live) < Date.parse(committed) && age > DEPLOY_GRACE_MS) {
      throw new Error(
        `the site has data from ${live}, but ${committed} is committed. The deploy may have failed.`,
      );
    }
  },
};

async function run(name) {
  let problem;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    if (attempt > 1) await new Promise((r) => setTimeout(r, WAIT_MS));
    try {
      await checks[name]();
      console.log(`ok    ${name}`);
      return null;
    } catch (err) {
      problem = err.cause?.code ?? err.message;
    }
  }
  console.log(`FAIL  ${name}: ${problem}`);
  return `- ${name}: ${problem}`;
}

const failures = (await Promise.all(Object.keys(checks).map(run))).filter(Boolean);

if (failures.length) {
  if (process.env.GITHUB_OUTPUT) {
    const report = `These checks failed on ${baseUrl}:\n\n${failures.join("\n")}`;
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `report<<END_REPORT\n${report}\nEND_REPORT\n`);
  }
  process.exit(1);
}
