import type { PostHog } from "posthog-js";
import { SHARE_REF_PARAM, SHARE_REF_VALUE, SHARE_SCORE_PARAM } from "./share";

const OPT_OUT_KEY = "analytics-opt-out";
const VISITOR_KEY = "top-songs-visitor";
const VISIT_COUNTED_KEY = "top-songs-visit-counted";

/**
 * True once analytics has been asked to start, which can be before PostHog has
 * loaded. posthog-js is about 84 KB gzipped, so it is imported after the page
 * hydrates instead of going in the main bundle. Events fired before it loads
 * wait in `pending`.
 */
let initialized = false;
let client: PostHog | null = null;
let pending: [string, Record<string, unknown> | undefined][] = [];
const MAX_PENDING = 50;
/** An opt-out that arrived while PostHog was still loading. */
let optOutWhileLoading = false;

/**
 * Sent on every event as `event_schema`. Bump it when an event's meaning
 * changes, so dashboards can split old data from new. See docs/analytics.md.
 *
 * 1: game_start and hl_start fired on page load.
 * 2: they fire on the first real move; page loads are quiz_loaded and hl_loaded.
 */
const EVENT_SCHEMA = 2;

interface VisitorRecord {
  /** ISO date only. The time of day is not needed. */
  first: string;
  last: string;
  visits: number;
}

/**
 * Counts returning visitors without identifying anyone.
 *
 * PostHog runs without cookies and keeps its state in sessionStorage, so every
 * visit looks like a new person. To see whether people come back, this keeps a
 * local count of visits and sends it with each event. There is no ID, only two
 * dates and a counter, so we can see what share of sessions are repeat visits
 * but cannot follow one person across visits.
 *
 * The cost is that there are no cohort retention curves, which need a stable
 * ID. Add one only if the repeat-visit numbers make it worth asking for consent.
 */
function recordVisit(): VisitorRecord | null {
  if (typeof window === "undefined") return null;

  const today = new Date().toISOString().slice(0, 10);

  try {
    const raw = localStorage.getItem(VISITOR_KEY);
    const existing: VisitorRecord | null = raw ? JSON.parse(raw) : null;

    // One visit per tab, not per page load, so client-side navigation does not
    // inflate the count.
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
    // Private mode, blocked storage or corrupt JSON. Carry on without it.
    return null;
  }
}

function daysBetween(from: string, to: string): number {
  const ms = Date.parse(to) - Date.parse(from);
  return Number.isFinite(ms) ? Math.max(0, Math.round(ms / 86_400_000)) : 0;
}

/**
 * Analytics is on by default. The only analytics data kept after the tab closes
 * is the visit counter above, which holds no ID. Opting out on the privacy page
 * saves that choice and deletes the counter.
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
      // Opting out also deletes the visit count.
      localStorage.removeItem(VISITOR_KEY);
      sessionStorage.removeItem(VISIT_COUNTED_KEY);
    } else {
      localStorage.removeItem(OPT_OUT_KEY);
    }
  } catch {
    // Storage blocked. The code below still applies the choice to this page.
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
      // The chunk failed to load, for example offline. Drop the queue and
      // allow a later retry.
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
    // Our own path, proxied to PostHog in next.config.ts. Ad blockers block
    // PostHog's domain but not ours.
    api_host: "/ingest",
    ui_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,

    // The app navigates client-side, so pageviews follow history changes.
    // Plain `true` only fires once, when PostHog starts.
    capture_pageview: "history_change",
    capture_pageleave: true,

    // Per tab and cleared when the tab closes. No cookies, but it lasts long
    // enough to count page views per session and entry pages.
    persistence: "sessionStorage",

    autocapture: false,

    // Session replay can be turned on from the PostHog dashboard without a
    // deploy. It would record clicks and typing, which the privacy policy does
    // not cover, so it is switched off here in code.
    disable_session_recording: true,

    // The same goes for the other features the dashboard can turn on. Each
    // would collect data the privacy policy does not cover, or show PostHog UI
    // to visitors.
    capture_heatmaps: false,
    capture_dead_clicks: false,
    capture_performance: false,
    capture_exceptions: false,
    disable_surveys: true,
    disable_product_tours: true,
    disable_conversations: true,
    disable_web_experiments: true,
  });

  client = posthog;

  posthog.register({ event_schema: EVENT_SCHEMA });
  watchForFirstInteraction();

  // Sent with every event in this session.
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
 * How we tell people from bots. Fires `first_interaction` once per tab, on the
 * first real tap, click or key press, and then adds `interacted: true` to every
 * event.
 *
 * A page load proves nothing, because a headless browser runs the same code a
 * person's browser does. Bots rarely tap or type, so a "human" session is one
 * that contains this event. Scrolling does not count, because scrapers scroll
 * to load lazy content.
 */
function watchForFirstInteraction() {
  try {
    if (sessionStorage.getItem(INTERACTED_KEY) === "true") {
      client?.register({ interacted: true });
      return;
    }
  } catch {
    // Storage blocked. Listen anyway.
  }

  const events = ["pointerdown", "keydown"] as const;
  const onInput = (e: Event) => {
    if (!e.isTrusted) return;
    events.forEach((name) => window.removeEventListener(name, onInput, true));
    try {
      sessionStorage.setItem(INTERACTED_KEY, "true");
    } catch {
      // At worst the event fires again on a later page load in this tab.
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
 * The player searched for an artist, either by typing and pressing enter
 * ("search") or by picking a suggestion ("autocomplete"). Landing on an artist
 * page is quiz_loaded, not a search.
 */
export function trackArtistSearch(
  artistName: string,
  method: "search" | "autocomplete",
) {
  capture("artist_search", { artist_name: artistName, method });
}

/**
 * The quiz has loaded. It needs no input, so it counts page loads, bots
 * included. Do not use it as the base for a completion rate.
 */
export function trackQuizLoaded(artistName: string, artistId: string) {
  capture("quiz_loaded", { artist_name: artistName, artist_id: artistId });
}

/**
 * The player's first move in a quiz: a guess, a hint or giving up. This is what
 * "started a game" means, and the base for completion rates.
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
    // The guess text is not sent. guessText is only set when the guess matched
    // no song, so it would be whatever the player typed. Its length tells us
    // as much without sending free text to a third party.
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
  // Which game, and the score, so we can see whether only winners share.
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
 * A visit that started from a shared result link. Fires once, on the landing
 * page, so we can see whether shares bring anyone in.
 */
function trackShareArrival() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get(SHARE_REF_PARAM) !== SHARE_REF_VALUE) return;
    // challenge_score is the sender's score from the link. Older links do not
    // have one. It is not checked here; the game ignores bad values.
    const score = params.get(SHARE_SCORE_PARAM);
    capture("share_arrival", {
      landing_path: window.location.pathname,
      challenge_score: score !== null && /^\d{1,4}$/.test(score) ? Number(score) : undefined,
    });
  } catch {
    // A malformed URL must not break analytics.
  }
}

/**
 * Higher or Lower has its own events instead of reusing game_start and
 * game_won, because the quiz scores out of 10 and this scores a streak.
 *
 * hl_loaded: the game is on screen. It needs no input, so it counts page loads.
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
 * A click from the end-of-game screen through to another artist. Most players
 * leave after one round, but those who reach a second artist usually keep
 * playing, so this measures whether the suggestions work.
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
 * A player going from the quiz to Higher or Lower after a low score. The link
 * only shows below 6/10, so this measures whether the easier game keeps those
 * players.
 */
export function trackModeSwitch(props: { from: string; score: number }) {
  capture("mode_switch", { from_artist: props.from, score: props.score });
}

/**
 * Someone who arrived from a challenge link finished their game. With
 * share_arrival, this shows whether challenges lead to games. A share event in
 * the same session shows who sends one back.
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
