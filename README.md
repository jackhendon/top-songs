# Top Songs

**Play it at [topsongs.io](https://www.topsongs.io)**

Top Songs is a set of free browser games built on Spotify streaming data. Pick any of nearly 3,000 artists and try to name their ten most-streamed songs, play higher or lower on stream counts, or take the daily challenge, where everyone gets the same chain and one attempt.

It started in the pub. My friends and I kept arguing over which tracks had the most streams and checking the answers on [Kworb](https://kworb.net) on our phones. It was always a good argument, so I turned it into a proper game.

## The games

| Mode | How it works |
| --- | --- |
| **Guess the top 10** | Pick an artist and type song titles. A correct guess slots into its rank. Guesses are unlimited but counted, so fewer is better. |
| **Higher or Lower** | Two songs, which has more Spotify plays? Keep going until you get one wrong. No recall needed. |
| **Daily Challenge** | Fifteen songs, one attempt, the same chain for every player that day. Resets at midnight UTC and produces a shareable result. |

Every artist also has its own server-rendered page (`/artist/[slug]`), so the catalogue is browsable and indexable by search engines without giving the answers away.

## How it was built

I treated this as a product, not a weekend demo. Most of the interesting work came from watching how people actually played and changing the game to match.

- **Designed from real player data.** Analytics showed the top-10 quiz was bimodal: about half of players scored 10/10 and around one in eight scored zero, with almost nobody in between. You either know an artist or you don't. Higher or Lower exists to give everyone a playable floor, because comparing two numbers needs no recall.
- **Questions that are fair to answer.** A random pair of songs is often a near-tie or a pair nobody has heard of. Pairs are filtered to a ratio band (1.2x to 3x apart) and to well-known tracks by well-followed artists, which lifted the share of decidable pairs from 55% to 80%.
- **Music scenes, not one global pool.** Over a third of players are not English-speaking, and Arctic Monkeys against Bad Bunny is a coin flip whichever side you're on. Each run stays within one scene (anglo, latin, k-pop, french, afro and nine more), mapped from Spotify genre tags in a hand-editable file.
- **A deterministic daily.** The daily chain comes from a seeded random generator, so every player gets the identical puzzle regardless of time zone or cache, and the share result means something.
- **Polite data collection.** Kworb has no API, so the catalogue is crawled once a week by a scheduled GitHub Action, slowly (three requests in flight, 350ms apart), and committed as a snapshot. Artist pages render from that snapshot instead of scraping on every request.
- **Guardrails over good intentions.** A crawl that quietly fails would ship thousands of empty pages, so the workflow compares the new snapshot against the old one and refuses to deploy if usable artists drop by more than 2%. Other checks assert that answers are never visible on page load, that the scene mapping actually matches real genre tags, and that the house style holds.
- **Privacy by default.** Game history lives in the browser's `localStorage` and never leaves the device. Analytics are cookieless.

## Stack

- [Next.js 16](https://nextjs.org) (App Router) with React 19 and TypeScript
- Tailwind CSS 4
- Zustand for game and history state, persisted to `localStorage`
- Spotify Web API for artist metadata and images; [Kworb](https://kworb.net) for stream counts, parsed with Cheerio
- `string-similarity` for forgiving song-title matching (ignores "feat.", remaster tags, punctuation and so on)
- PostHog for cookieless product analytics
- Deployed on Vercel; GitHub Actions runs the weekly data refresh, which commits the new snapshot and triggers a deploy

## Project layout

```
app/          Routes: home, /artist/[slug], /higher-lower, /daily, /directory, /faq, plus API routes
components/   Game boards, guess input, autocomplete, cards and layout
lib/          Game logic (song matching, higher/lower, daily seeding), stores, analytics, SEO helpers
data/         Committed artist snapshot, scene mapping, overrides and related artists
scripts/      Crawler, related-artist builder and the data and content checks
.github/      Weekly refresh workflow
docs/         Design notes and proposals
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

The committed snapshot in `data/` means artist pages work straight away, with no crawl needed.

### Useful scripts

| Command | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Standard Next.js development, build and production server |
| `npm run lint` | ESLint |
| `npm run snapshot` | Rebuild the artist snapshot from Spotify and Kworb. Resumes by default; add `-- --limit 25` for a smoke test or `-- --force` for a full refresh |
| `npm run related` | Recompute related artists from the snapshot |
| `npm run check:spoilers` | Check a running server never shows answers on page load |
| `npm run check:scenes` | Check the scene mapping against the real genre tags |
| `npm run check:style` | Check the copy for house-style violations |

## Data and credits

Stream counts come from [Kworb.net](https://kworb.net), which aggregates publicly available Spotify data. They are a close approximation, refreshed weekly, not live figures. Top Songs is an independent fan project and is not affiliated with Spotify. Artist names, images and trademarks belong to their owners.

Built by [Jack Hendon](https://jackhendon.com).
