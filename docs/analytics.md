# Analytics events

What each PostHog event means, and the rules for counting people. Dashboards
should be built from this file, and any change to an event's meaning should
update it in the same PR.

Every event carries `event_schema`. It was absent before schema 2, so
`event_schema IS NULL` means the old definitions below.

## Schema 2 (current)

### What changed from schema 1

| Before (schema 1) | After (schema 2) | Why |
|---|---|---|
| `game_start` fired when an artist page finished loading | `quiz_loaded` fires on load. `game_start` fires on the player's first move: a guess, a hint or giving up | Load events fire for headless browsers too, so `game_won / game_start` had page loads (bots included) in the denominator |
| `artist_search` with `method: "seo-page"` fired on every artist page load | Removed. `quiz_loaded` covers it | A home-page search fired `artist_search` twice, once on submit and again on landing |
| `hl_start` fired when /daily or /higher-lower finished loading | `hl_loaded` fires on load. `hl_start` fires on the first higher or lower call | Same problem as `game_start` |
| No human signal | `first_interaction` fires once per tab on the first real key press or tap, and every later event carries `interacted: true` | Lets "human" mean someone who touched the page |
| `trackArtistSearch` accepted `url-direct` | Removed | Never sent |

Events that did not change: `$pageview`, `$pageleave`, `guess`, `hint_reveal`,
`game_won`, `game_abandoned`, `hl_end`, `share`, `share_arrival`,
`next_artist_click`, `mode_switch`, `donation_click`, `profile_view`,
`history_cleared`, `error`.

### Dashboard changes needed

- Any insight on `game_start` or `hl_start`: counts drop sharply from the deploy
  date. That drop is the bots and the bounced page loads leaving, not a fall in
  play. Add an annotation on the deploy date.
- Completion rate: `game_won / game_start` is now a real completion rate. For a
  load-to-play rate, use `game_start / quiz_loaded`.
- Search counts: filter `artist_search` to `method IN ('search', 'autocomplete')`
  for history, since schema 1 also sent `seo-page`.
- "Human" sessions: use the rule below, not "has an event other than a
  pageview".

### Events with no user input

These fire for anyone who loads the page, including headless browsers. Never
use them to decide someone is human, and never as a completion denominator.

| Event | When | Properties |
|---|---|---|
| `$pageview`, `$pageleave` | Every navigation | PostHog defaults |
| `quiz_loaded` | Artist quiz data loaded and the board is ready | `artist_name`, `artist_id` |
| `hl_loaded` | /daily or /higher-lower ready | `mode` (`daily`, `unlimited`), `puzzle_number`, `already_played` |
| `share_arrival` | A page opened from a shared result link (`?ref=share`) | `landing_path`, `challenge_score` (the sender's score, from `?s=`; absent on older links) |
| `profile_view` | /profile opened | `games_played` |
| `error` | A failed fetch, including 429s, or a search for an artist we do not have | `error_type`, `error_message`, context |

### Events that need a real action

| Event | When | Properties |
|---|---|---|
| `first_interaction` | First trusted `pointerdown` or `keydown` in the tab. Once per tab | `input` (`pointer`, `key`), `path` |
| `artist_search` | Home-page search submitted or suggestion picked | `artist_name`, `method` (`search`, `autocomplete`) |
| `game_start` | First move in a quiz | `artist_name`, `artist_id`, `first_action` (`guess`, `hint`, `give_up`), `seconds_to_first_action` |
| `guess` | Each quiz guess | `artist_name`, `guess_length`, `correct`, `is_overflow`, `position`, `total_guesses` |
| `hint_reveal` | Hint used | `slot_index`, `hint_level`, `hint_type`, `hints_used`, `guesses_used` |
| `game_won` | All 10 slots revealed by guessing or hints | `total_guesses`, `time_seconds`, `overflow_count` |
| `game_abandoned` | Gave up, or left the page after at least one guess | `guesses_used`, `slots_revealed` |
| `hl_start` | First higher or lower call of a run | `mode`, `puzzle_number` |
| `hl_end` | Run over: a wrong call, or the daily chain completed | `mode`, `streak`, `puzzle_number`, `day_streak` (daily only: consecutive days played in this browser, today included) |
| `challenge_result` | Someone who arrived from a challenge link finished their game. Not sent for a daily finished before the visit | `mode` (`quiz`, `daily`, `higher-lower`), `score`, `challenge_score`, `outcome` (`beat`, `tied`, `lost`) |
| `share` | Result shared or copied | `artist_name`, `platform`, `mode`, `score` |
| `next_artist_click` | End screen link to another artist | `from_artist`, `to_slug`, `outcome` |
| `mode_switch` | Quiz end screen link to higher/lower | `from_artist`, `score` |
| `donation_click`, `history_cleared` | As named | |

`game_start.seconds_to_first_action` is time from load to first move.
`game_won.time_seconds` still counts from load, as before, so it includes
reading time.

### Properties on every event

| Property | Meaning |
|---|---|
| `event_schema` | `2` from this change. Absent on older events |
| `interacted` | `true` once the tab has had a real key press or tap. Absent before that, so the event that caused it (and anything earlier in that page load) will not carry it |
| `is_returning`, `visit_count`, `days_since_first_visit` | From the local visit tally in `lib/analytics.ts` |

## Counting people

Persistence is per tab (`sessionStorage`), so a PostHog "user" is a tab and
unique users equal sessions. Returning visitors come from `is_returning`.

**Human session:** a session with a `first_interaction` event.

```sql
-- Human sessions per day
SELECT toDate(timestamp) AS day, count(DISTINCT properties.$session_id) AS human_sessions
FROM events
WHERE event = 'first_interaction'
  AND timestamp >= now() - INTERVAL 30 DAY
GROUP BY day ORDER BY day
```

**Players:** sessions with `game_start` or `hl_start`.

```sql
-- Players per day, by game
SELECT toDate(timestamp) AS day,
       uniqIf(properties.$session_id, event = 'game_start') AS quiz_players,
       uniqIf(properties.$session_id, event = 'hl_start' AND properties.mode = 'daily') AS daily_players,
       uniqIf(properties.$session_id, event = 'hl_start' AND properties.mode = 'unlimited') AS hl_players
FROM events
WHERE event IN ('game_start', 'hl_start')
  AND timestamp >= now() - INTERVAL 30 DAY
GROUP BY day ORDER BY day
```

**Returning players** (the retention number this site can measure without an
identifier):

```sql
SELECT toDate(timestamp) AS day,
       uniqIf(properties.$session_id, properties.is_returning = true) AS returning,
       uniq(properties.$session_id) AS all_players
FROM events
WHERE event IN ('game_start', 'hl_start')
  AND timestamp >= now() - INTERVAL 30 DAY
GROUP BY day ORDER BY day
```

**Challenge loop:** shared links carry the sender's score (`?ref=share&s=7`,
plus `&p=<puzzle>` on the daily). Follow `share_arrival` with a
`challenge_score`, then `challenge_result`, then `share` in the same session.

```sql
SELECT toDate(timestamp) AS day,
       uniqIf(properties.$session_id, event = 'share_arrival' AND properties.challenge_score IS NOT NULL) AS challenged,
       uniqIf(properties.$session_id, event = 'challenge_result') AS finished,
       uniqIf(properties.$session_id, event = 'challenge_result' AND properties.outcome = 'beat') AS beat_it
FROM events
WHERE event IN ('share_arrival', 'challenge_result')
  AND timestamp >= now() - INTERVAL 30 DAY
GROUP BY day ORDER BY day
```

For dates before schema 2, the closest equivalent to "human" is a session with
any event from the "real action" table above, with `artist_search` limited to
`method IN ('search', 'autocomplete')`.
