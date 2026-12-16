import type { PostHog } from "posthog-js";
import { SHARE_REF_PARAM, SHARE_REF_VALUE, SHARE_SCORE_PARAM } from "./share";

const OPT_OUT_KEY = "analytics-opt-out";
const VISITOR_KEY = "top-songs-visitor";
const VISIT_COUNTED_KEY = "top-songs-visit-counted";

/**
 * True once analytics has been asked to start, which is before PostHog itself
 * has loaded. posthog-js is ~84 KB gzipped, so it is loaded with a dynamic
 * import after the page has hydrated rather than shipped in the bundle every
 * page waits on. Events fired in the meantime wait in `pending`.
 */
let initialized = false;
let client: PostHog | null = null;
let pending: [string, Record<string, unknown> | undefined][] = [];
const MAX_PENDING = 50;
/** An opt-out that arrived while PostHog was still loading. */
let optOutWhileLoading = false;

/**
 * Bumped whenever an event's meaning changes, and sent on every event as
 * `event_schema`, so a dashboard can split old definitions from new ones
 * instead of guessing from a deploy date. See docs/analytics.md.
 *
 * 1: game_start and hl_start fired on page load.
 * 2: they fire on the first real move; page loads are quiz_loaded and hl_loaded.
 */
const EVENT_SCHEMA = 2;

interface VisitorRecord {
  /** ISO date, day granularity. Not a timestamp: no need to know the minute. */
  first: string;
  last: string;
  visits: number;
}

/**
 * Counts returning visitors without identifying anyone.
 *
 * Analytics runs cookieless with sessionStorage persistence, so PostHog treats
 * every visit as a brand new person and cannot answer "does anyone come back".
 * That is the single most important thing we do not know about this site.
 *
 * Rather than reinstate a persistent identifier (which would drag the consent
 * question back with it), keep a local tally and send it as event properties.
 * The result is aggregate: we learn that 40% of sessions are from someone who
 * has been before, without being able to follow any individual across visits.
 * There is deliberately no generated id here, only two dates and a counter.
 *
 * This does mean no true cohort retention, since day-1/day-7 curves by
 * acquisition date need a stable identity. Aggregate first; escalate only if
 * the numbers say returners are worth chasing.
 */
function recordVisit(): VisitorRecord | null {
  if (typeof window === "undefined") return null;

  const today = new Date().toISOString().slice(0, 10);

  try {
    const raw = localStorage.getItem(VISITOR_KEY);
    const existing: VisitorRecord | null = raw ? JSON.parse(raw) : null;

    // Count one visit per tab, not per page load, or client-side navigation
    // would inflate it.
    const alreadyCounted =
      sessionStorage.getItem(VISIT_COUNTED_KEY) === "true";

    const record: VisitorRecord = existing
      ? {
          first: existing.first ?? today,
          last: today,
          visits: existing.visits + (alreadyCounted ? 0 : 1),
        }
      : { first: today, last: today, visits: 1 };

    localStorage.setItem(VISITOR_KEY, JSON.stringify(record));
    sessionStorage.setItem(VISIT_COUNTED_KEY, "true");
    return record;
  } catch {
    // Private mode, blocked storage, or corrupt JSON. Returning-visitor data
    // is a nice-to-have; never let it break analytics or the page.
    return null;
  }
}

function daysBetween(from: string, to: string): number {
  const ms = Date.parse(to) - Date.parse(from);
  return Number.isFinite(ms) ? Math.max(0, Math.round(ms / 86_400_000)) : 0;
}

/**
 * Analytics runs by default. The only analytics data that outlives the tab is
 * the visit counter above, which holds no identifier. Anyone who would rather
 * not be counted can opt out from the privacy page: that persists the
 * preference and deletes the visit counter.
 */
export function hasOptedOut(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(OPT_OUT_KEY) === "true";
  } catch {
    return false;
  }
}

export function setOptedOut(optedOut: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (optedOut) {
      localStorage.setItem(OPT_OUT_KEY, "true");
      // Opting out of being counted should also forget the count.
      localStorage.removeItem(VISITOR_KEY);
      sessionStorage.removeItem(VISIT_COUNTED_KEY);
    } else {
      localStorage.removeItem(OPT_OUT_KEY);
    }
  } catch {
    // Storage unavailable (private mode, blocked). Fall through to the
    // in-memory switch below so the choice still applies to this page.
  }

  if (!initialized) {
    if (!optedOut) initPostHog();
    return;
  }

  if (!client) {
    // Still loading: startPostHog checks this before it initialises.
    optOutWhileLoading = optedOut;
    if (optedOut) pending = [];
    return;
  }

  if (optedOut) {
    client.opt_out_capturing();
  } else {
    client.opt_in_capturing();
  }
}

export function initPostHog() {
  if (typeof window === "undefined" || initialized) return;
  if (process.env.NODE_ENV === "development") return;
  if (hasOptedOut()) return;

  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;

  if (!key) return;

  initialized = true;
  optOutWhileLoading = false;
  import("posthog-js")
    .then(({ default: posthog }) => startPostHog(posthog, key))
    .catch(() => {
      // Chunk failed to load (offline, flaky network). Analytics is optional;
      // drop what was queued and allow a later retry.
      initialized = false;
      pending = [];
    });
}

function startPostHog(posthog: PostHog, key: string) {
  if (optOutWhileLoading) {
    initialized = false;
    pending = [];
    return;
  }

  posthog.init(key, {
    // First-party path, rewritten to PostHog in next.config.ts. Requests to a
    // third-party analytics domain are on every standard blocklist; requests
    // to our own origin are not.
    api_host: "/ingest",
    ui_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,

    // The app navigates client-side, so pageviews have to follow history
    // changes. Plain `true` only fires once, on init, which made page views
    // indistinguishable from sessions.
    capture_pageview: "history_change",
    capture_pageleave: true,

    // Per-tab, cleared when the tab closes. No cookies and nothing that
    // outlives the visit, but stable enough within a visit that page views per
    // session and entry pages are real numbers rather than restating pageloads.
    persistence: "sessionStorage",

    autocapture: false,

    // Replay is otherwise switchable on from the PostHog dashboard with no
    // code change and no deploy. It would capture DOM interaction and typed
    // input, far beyond what the privacy policy describes, so the guarantee
    // lives here in the repo rather than in a project setting.
    disable_session_recording: true,

    // The same applies to everything else the dashboard can switch on
    // remotely. Each would collect data the privacy policy does not describe
    // (click and scroll positions, page performance, error details) or put
    // PostHog UI in front of visitors, so pin them off here too.
    capture_heatmaps: false,
    capture_dead_clicks: false,
    capture_performance: false,
    capture_exceptions: false,
    disable_surveys: true,
    disable_product_tours: true,
    disable_conversations: true,
    disable_web_experiments: true,

    debug: (process.env.NODE_ENV as string) === "development",
  });

  client = posthog;

  posthog.register({ event_schema: EVENT_SCHEMA });
  watchForFirstInteraction(posthog);

  // Attach to every event in this session so any insight can split on it.
  const visitor = recordVisit();
  if (visitor) {
    posthog.register({
      is_returning: visitor.visits > 1,
      visit_count: visitor.visits,
      days_since_first_visit: daysBetween(visitor.first, visitor.last),
    });
  }

  trackShareArrival();

  const queued = pending;
  pending = [];
  for (const [event, properties] of queued) posthog.capture(event, properties);
}

function capture(event: string, properties?: Record<string, unknown>) {
  if (typeof window === "undefined" || !initialized) return;
  if (!client) {
    if (pending.length < MAX_PENDING) pending.push([event, properties]);
    return;
  }
  client.capture(event, properties);
}

const INTERACTED_KEY = "top-songs-interacted";

/**
 * The human signal. Fires `first_interaction` once per tab, on the first
 * trusted pointer press or key press, and from then on marks every event with
 * `interacted: true`.
 *
 * Page loads prove nothing: a headless browser with a normal user agent runs
 * every mount effect a person does. Scrapers load and leave; they almost never
 * press a key or tap. So "human" is defined as a session containing this
 * event, never as a session containing some event other than a pageview.
 * Scrolling is deliberately excluded, because scrapers scroll to trigger lazy
 * loading.
 */
function watchForFirstInteraction(posthog: PostHog) {
  try {
    if (sessionStorage.getItem(INTERACTED_KEY) === "true") {
      client?.register({ interacted: true });
      return;
    }
  } catch {
    // Storage blocked: fall through and listen anyway.
  }

  const events = ["pointerdown", "keydown"] as const;
  const onInput = (e: Event) => {
    if (!e.isTrusted) return;
    events.forEach((name) => window.removeEventListener(name, onInput, true));
    try {
      sessionStorage.setItem(INTERACTED_KEY, "true");
    } catch {
      // Worst case the event fires again in a later page load of this tab.
    }
    capture("first_interaction", {
      input: e.type === "keydown" ? "key" : "pointer",
      path: window.location.pathname,
    });
    client?.register({ interacted: true });
  };
  events.forEach((name) =>
    window.addEventListener(name, onInput, { capture: true, passive: true }),
  );
}

/**
 * A search the player made: typed and submitted ("search") or picked from the
 * suggestions ("autocomplete"). Landing on an artist page is not a search; that
 * is quiz_loaded.
 */
export function trackArtistSearch(
  artistName: string,
  method: "search" | "autocomplete",
) {
  capture("artist_search", { artist_name: artistName, method });
}

/**
 * The quiz finished loading and is ready to play. Fires with no user input, so
 * it counts page loads (bots included), not players. It is the top of the
 * funnel, never the denominator of a completion rate.
 */
export function trackQuizLoaded(artistName: string, artistId: string) {
  capture("quiz_loaded", { artist_name: artistName, artist_id: artistId });
}

/**
 * The player made their first move in a quiz: a guess, a hint or giving up.
 * This is what "started a game" means, and the denominator for completion.
 */
export function trackGameStart(props: {
  artistName: string;
  artistId: string;
  firstAction: "guess" | "hint" | "give_up";
  secondsToFirstAction: number;
}) {
  capture("game_start", {
    artist_name: props.artistName,
    artist_id: props.artistId,
    first_action: props.firstAction,
    seconds_to_first_action: props.secondsToFirstAction,
  });
}

export function trackGuess(props: {
  artistName: string;
  guessText: string;
  correct: boolean;
  isOverflow: boolean;
  position?: number;
  totalGuesses: number;
}) {
  capture("guess", {
    artist_name: props.artistName,
    // The raw text is deliberately not sent. This event only fires with a
    // guessText when the guess matched no song, so the only values it could
    // carry are arbitrary keyboard input, never a track title. That is
    // unbounded user-typed content going to a third-party processor for no
    // analytical gain: the length distribution answers the same questions.
    guess_length: props.guessText.length,
    correct: props.correct,
    is_overflow: props.isOverflow,
    position: props.position,
    total_guesses: props.totalGuesses,
  });
}

export function trackGameWon(props: {
  artistName: string;
  artistId: string;
  totalGuesses: number;
  timeSeconds: number;
  overflowCount: number;
}) {
  capture("game_won", {
    artist_name: props.artistName,
    artist_id: props.artistId,
    total_guesses: props.totalGuesses,
    time_seconds: props.timeSeconds,
    overflow_count: props.overflowCount,
  });
}

export function trackGameAbandoned(props: {
  artistName: string;
  guessesUsed: number;
  slotsRevealed: number;
}) {
  capture("game_abandoned", {
    artist_name: props.artistName,
    guesses_used: props.guessesUsed,
    slots_revealed: props.slotsRevealed,
  });
}

export function trackShare(
  artistName: string,
  platform: "clipboard" | "twitter" | "native",
  // Optional so older call sites keep working. Which game and how well it went
  // are what say whether sharing is a winners-only behaviour.
  detail?: { mode: "quiz" | "daily" | "higher-lower"; score: number },
) {
  capture("share", {
    artist_name: artistName,
    platform,
    mode: detail?.mode,
    score: detail?.score,
  });
}

/**
 * A visit that began from a shared result. Shares were 0.3% of finished games
 * with no way to tell whether any of them brought anyone back; this is the
 * other half of that loop. Fired once, on the page the link landed on.
 */
function trackShareArrival() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get(SHARE_REF_PARAM) !== SHARE_REF_VALUE) return;
    // challenge_score: the sender's score carried by the link (absent on
    // links shared before challenge links existed). Unvalidated here; the
    // game ignores out-of-range values.
    const score = params.get(SHARE_SCORE_PARAM);
    capture("share_arrival", {
      landing_path: window.location.pathname,
      challenge_score: score !== null && /^\d{1,4}$/.test(score) ? Number(score) : undefined,
    });
  } catch {
    // Never let a malformed URL break analytics.
  }
}

/**
 * Higher/lower events are kept separate from the artist quiz rather than reusing
 * game_start and game_won. The two modes measure different things: the quiz is
 * pass/fail on recall, this is a streak. Merging them would make both harder to
 * read.
 *
 * hl_loaded: the game is on screen. No input needed, so it counts page loads.
 * `already_played` is true when today's daily was finished earlier and the
 * stored result is shown instead of the game.
 */
export function trackHigherLowerLoaded(props: {
  mode: "daily" | "unlimited";
  puzzleNumber?: number;
  alreadyPlayed: boolean;
}) {
  capture("hl_loaded", {
    mode: props.mode,
    puzzle_number: props.puzzleNumber,
    already_played: props.alreadyPlayed,
  });
}

/** hl_start: the first higher or lower call of a run. A real player. */
export function trackHigherLowerStart(props: {
  mode: "daily" | "unlimited";
  puzzleNumber?: number;
}) {
  capture("hl_start", { mode: props.mode, puzzle_number: props.puzzleNumber });
}

export function trackHigherLowerEnd(props: {
  mode: "daily" | "unlimited";
  streak: number;
  puzzleNumber?: number;
  /** Daily only: consecutive days played in this browser, today included. */
  dayStreak?: number;
}) {
  capture("hl_end", {
    mode: props.mode,
    streak: props.streak,
    puzzle_number: props.puzzleNumber,
    day_streak: props.dayStreak,
  });
}

export function trackError(
  errorType: string,
  errorMessage: string,
  context?: Record<string, unknown>,
) {
  capture("error", {
    error_type: errorType,
    error_message: errorMessage,
    ...context,
  });
}

export function trackHintReveal(props: {
  artistName: string;
  slotIndex: number; // 1-based rank position
  hintLevel: 1 | 2; // 1 = first letter, 2 = full answer
  hintsUsed: number; // cumulative hints used in this game
  guessesUsed: number;
}) {
  capture("hint_reveal", {
    artist_name: props.artistName,
    slot_index: props.slotIndex,
    hint_level: props.hintLevel,
    hint_type: props.hintLevel === 1 ? "first_letter" : "full_answer",
    hints_used: props.hintsUsed,
    guesses_used: props.guessesUsed,
  });
}

/**
 * A click from the end-of-game screen through to another artist.
 *
 * This is the whole point of that block: 83% of players who finish one round
 * leave, but anyone who reaches a second artist almost always keeps going.
 * Without this event there is no way to tell whether the block moved that.
 */
export function trackNextArtist(props: {
  fromArtist: string;
  toSlug: string;
  outcome: "won" | "gave_up";
}) {
  capture("next_artist_click", {
    from_artist: props.fromArtist,
    to_slug: props.toSlug,
    outcome: props.outcome,
  });
}

/**
 * A player leaving the artist quiz for higher/lower after a low score. Offered
 * only below 6/10, so this measures whether the lower-floor game actually
 * rescues the people the recall format loses.
 */
export function trackModeSwitch(props: { from: string; score: number }) {
  capture("mode_switch", { from_artist: props.from, score: props.score });
}

/**
 * Someone who arrived from a challenge link finished their game. Together with
 * share_arrival this says whether challenges turn into play, and whether
 * winners or losers send one back (follow with share in the same session).
 */
export function trackChallengeResult(props: {
  mode: "quiz" | "daily" | "higher-lower";
  score: number;
  challengeScore: number;
  outcome: "beat" | "tied" | "lost";
}) {
  capture("challenge_result", {
    mode: props.mode,
    score: props.score,
    challenge_score: props.challengeScore,
    outcome: props.outcome,
  });
}

export function trackDonationClick() {
  capture("donation_click");
}

export function trackProfileView(props: { gamesPlayed: number }) {
  capture("profile_view", { games_played: props.gamesPlayed });
}

export function trackHistoryCleared(props: { gamesCleared: number }) {
  capture("history_cleared", { games_cleared: props.gamesCleared });
}
