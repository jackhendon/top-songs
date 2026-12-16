# Per-artist gameplay stats

**Status: idea only. Nothing built.**

The idea is to show how players do on each artist's page: the average score,
the share of players who got each track, the track most people miss, and how
many games have been played.

## Where the data would come from

Nothing is stored on a server. Game history (`lib/historyStore.ts`) is kept in
the player's browser and never sent anywhere, so it cannot be added up.

PostHog already gets everything needed, though. Each guess sends a `guess`
event with `correct` and `position`, and games send `game_start`, `game_won`,
`game_abandoned` and `hint_reveal`. See [analytics.md](analytics.md).

| Stat | How to work it out |
|---|---|
| Average score out of 10 | Slots revealed in `game_won` and `game_abandoned` |
| Share of players who got each track | `guess` events with `correct` and `position = n`, divided by `game_start`, per artist |
| Most-missed track | The track with the lowest share |
| Games played | `game_start` count per artist |

So no new storage is needed. A build script could query PostHog, write
`data/gameplay-stats.json` and let the page read it, the same way the artist
snapshot works. It would need a `POSTHOG_PERSONAL_API_KEY` secret.

## Why not yet

There are not enough games. When this was written, PostHog had about 490
events a day, roughly 20 to 30 games across about 3,000 artists. Most artists
would have no games at all. A line like "only 14% of players got this track"
needs hundreds of games behind it, and a wrong number on a page we want Google
to trust is worse than no number.

Two more things to know about the existing data:

- Before the analytics changes in late 2026, events only fired for visitors
  who accepted a consent banner, so older numbers undercount play.
- `game_abandoned` only fires when a player gives up or leaves after at least
  one guess. Closing the tab before that sends nothing.

## How to do it when there is enough data

1. Wait until enough artists have enough games. The number that matters is
   games per artist, not games per day.
2. Set a minimum, for example 50 finished games, and show nothing below it.
   Put this in code, so thin stats cannot appear on smaller artists.
3. Add `scripts/build-gameplay-stats.mjs`, like the snapshot script: query
   PostHog, write `data/gameplay-stats.json`, and read it on the page. No
   database and no queries at request time.

## If a database is wanted instead

PostHog avoids new infrastructure, so there should be a good reason for a
database. If one is wanted, the smallest version is one row per finished game:

```sql
CREATE TABLE game_result (
  id           bigserial PRIMARY KEY,
  artist_slug  text        NOT NULL,
  finished_at  timestamptz NOT NULL DEFAULT now(),
  outcome      text        NOT NULL,  -- 'won' | 'gave_up'
  guesses      smallint    NOT NULL,
  hints_used   smallint    NOT NULL,
  seconds      integer     NOT NULL,
  -- Which of the ten were guessed, as a 10-bit mask. Gives per-track hit rates
  -- without a row per guess or any free text.
  revealed     smallint    NOT NULL
);

CREATE INDEX ON game_result (artist_slug, finished_at DESC);
```

At 30 games a day that is about 11,000 rows a year, well inside the free tier
of Vercel Postgres, Neon or Supabase. The real costs are an open write
endpoint that people could abuse, and looking after migrations.

Either way, do not store what players type. Match each guess to a track at the
time and store which tracks were guessed, as the `revealed` mask does.
