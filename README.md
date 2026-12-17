# Top Songs

**Play it at [topsongs.io](https://www.topsongs.io)**

Top Songs is a set of free browser games built on Spotify streaming data. Pick any of nearly 3,000 artists and try to name their ten most-streamed songs, play higher or lower on stream counts, or take the daily challenge, where everyone gets the same chain and one attempt.

It started in the pub. My friends and I kept arguing about which songs had the most streams and checking [Kworb](https://kworb.net) on our phones, so I turned it into a game.

## The games

| Mode | How it works |
| --- | --- |
| **Guess the top 10** | Pick an artist and type song titles. A correct guess slots into its rank. Guesses are unlimited but counted, so fewer is better. |
| **Higher or Lower** | Two songs: which has more Spotify streams? Keep going until you get one wrong. You don't need to know the artist. |
| **Daily Challenge** | Fifteen songs, one attempt, the same for every player that day. Resets at midnight UTC and gives you a result to share. |

Every artist has its own page (`/artist/[slug]`), rendered on the server, so search engines can index the whole catalogue. The answers stay hidden until you play.

## How it was built

Most of the work came from watching how people played and changing the game to suit them.

### Higher or Lower came from the quiz data

About half of players scored 10/10 on the top 10 quiz and about one in eight scored zero, with few in between. You either know an artist or you don't. Higher or Lower gives everyone something they can play, because comparing two numbers needs no knowledge of a particular artist.

### Fair questions

A random pair of songs is often a near-tie, or two songs nobody has heard of. Pairs are limited to songs between 1.2 and 3 times apart, by artists with a big following. That raised the share of pairs a player can reason about from 55% to 80%.

### One music scene per run

Over a third of players are not English speakers, and Arctic Monkeys against Bad Bunny is a guess for most people whichever side they know. Each run stays within one scene (anglo, latin, k-pop, french, afro and nine more), based on Spotify's genre tags and a file that can be edited by hand.

### The same daily for everyone

The daily chain comes from a random number generator seeded with the date, so every player gets the same puzzle wherever they are, and shared scores can be compared.

### Light load on Kworb

Kworb has no API. A scheduled GitHub Action crawls it once a week, slowly (three requests at a time, 350ms apart), and commits the result as a snapshot. Artist pages render from that snapshot instead of scraping on every request.

### Checks that catch bad data

A failed crawl could put thousands of empty pages live. The weekly job compares the new snapshot with the old one and stops the deploy if usable artists drop by more than 2%. Other checks make sure answers are never visible when a page loads, that the scene mapping matches real genre tags, and that the house style holds. CI runs lint, type checks, unit tests and a build on every pull request.

### Privacy

Game history stays in your browser's `localStorage`. Analytics use no cookies, and you can opt out on the privacy page.

## Stack

- [Next.js 16](https://nextjs.org) (App Router) with React 19 and TypeScript
- Tailwind CSS 4
- Zustand for game and history state, persisted to `localStorage`
- Spotify Web API for artist metadata and images; [Kworb](https://kworb.net) for stream counts, parsed with Cheerio
- `string-similarity` for matching song titles with typos (it also ignores "feat.", remaster tags and punctuation)
- PostHog for cookieless product analytics
- Vitest for unit tests
- Hosted on Vercel. GitHub Actions runs CI and the weekly data refresh, which commits the new snapshot and triggers a deploy

## Project layout

```
app/          Routes: home, /artist/[slug], /higher-lower, /daily, /directory, /faq, plus API routes
components/   Game boards, guess input, autocomplete, cards and layout
lib/          Game logic (song matching, higher/lower, daily seeding), stores, analytics, SEO helpers
data/         Committed artist snapshot, scene mapping, overrides and related artists
scripts/      Crawler, related-artist builder and the data and content checks
.github/      CI, the weekly data refresh and its freshness check
docs/         Analytics events and design notes
```

## Running it locally

You need Node.js 20 or later and a free [Spotify developer app](https://developer.spotify.com/dashboard) for the client ID and secret.

```bash
git clone https://github.com/jackhendon/top-songs.git
cd top-songs
npm install
```

Create `.env.local` in the project root:

```bash
SPOTIFY_CLIENT_ID=your-client-id
SPOTIFY_CLIENT_SECRET=your-client-secret

# Optional. Analytics are skipped in development.
# NEXT_PUBLIC_POSTHOG_KEY=
# NEXT_PUBLIC_POSTHOG_HOST=https://eu.i.posthog.com
```

Then start the dev server and open [http://localhost:3000](http://localhost:3000):

```bash
npm run dev
```

Artist pages work straight away from the snapshot in `data/`, with no crawl needed.

### Useful scripts

| Command | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Standard Next.js development, build and production server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no output |
| `npm test` | Unit tests (Vitest) |
| `npm run snapshot` | Rebuild the artist snapshot from Spotify and Kworb. Resumes by default; add `-- --limit 25` for a smoke test or `-- --force` for a full refresh |
| `npm run related` | Recompute related artists from the snapshot |
| `npm run check:spoilers` | Check that a running server never shows answers on page load |
| `npm run check:scenes` | Check the scene mapping against the real genre tags |
| `npm run check:style` | Check our own text for em-dashes (house style) |

## Data and credits

Stream counts come from [Kworb.net](https://kworb.net), which collects public Spotify data. They are close estimates, updated weekly, not live figures. Top Songs is an independent fan project and is not affiliated with Spotify. Artist names, images and trademarks belong to their owners.

Built by [Jack Hendon](https://jackhendon.com).
