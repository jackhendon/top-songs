import { formatTime, pluralize } from "./format";

/**
 * Sharing results.
 *
 * No data imports here. This runs in client components, and importing the
 * artist list would add 130 KB to the browser bundle.
 */

// The full URL with https and www. Some messaging apps do not turn a bare
// "topsongs.io" into a link.
const SITE_ORIGIN = "https://www.topsongs.io";

// Marks a visit as coming from a shared result. Read in lib/analytics.ts.
export const SHARE_REF_PARAM = "ref";
export const SHARE_REF_VALUE = "share";

// The sender's score, and for the daily the puzzle number, so the person who
// opens the link has a score to beat. Read in lib/challenge.ts.
export const SHARE_SCORE_PARAM = "s";
export const SHARE_PUZZLE_PARAM = "p";

export interface SharePayload {
  /** The message, without the link. */
  text: string;
  /** Where the link goes: the same game the sender played. */
  url: string;
}

function shareUrl(
  path: string,
  challenge?: { score: number; puzzleNumber?: number },
): string {
  const params = new URLSearchParams({ [SHARE_REF_PARAM]: SHARE_REF_VALUE });
  if (challenge) {
    params.set(SHARE_SCORE_PARAM, String(challenge.score));
    if (challenge.puzzleNumber !== undefined) {
      params.set(SHARE_PUZZLE_PARAM, String(challenge.puzzleNumber));
    }
  }
  return `${SITE_ORIGIN}${path}?${params.toString()}`;
}

/** One square per answer: green for right, red for wrong. */
export function resultGrid(cells: boolean[]): string {
  return cells.map((hit) => (hit ? "🟩" : "🟥")).join("");
}

export function buildQuizShare(props: {
  artistName: string;
  slug: string;
  /** Which of the ten ranks were guessed, in rank order. */
  guessed: boolean[];
  totalGuesses: number;
  hintsUsed: number;
  /** Seconds. Zero when unknown, for example a restored game. */
  elapsedSeconds: number;
}): SharePayload {
  const score = props.guessed.filter(Boolean).length;

  // Half of players who finish get 10/10, so the grid alone is usually all
  // green. Guesses and time are what a friend can try to beat.
  const stats = [
    `${score}/10 in ${props.totalGuesses} ${pluralize(props.totalGuesses, "guess", "guesses")}`,
    props.hintsUsed > 0
      ? `${props.hintsUsed} ${pluralize(props.hintsUsed, "hint")}`
      : null,
    props.elapsedSeconds > 0 ? formatTime(props.elapsedSeconds) : null,
  ]
    .filter(Boolean)
    .join(", ");

  // A low score reads better as a dare.
  const challenge =
    score <= 5 ? "Harder than it looks. Can you do better?" : "Can you beat me?";

  const text = [
    `${props.artistName} top 10 on Top Songs`,
    resultGrid(props.guessed.slice(0, 5)),
    resultGrid(props.guessed.slice(5, 10)),
    stats,
    challenge,
  ].join("\n");

  return { text, url: shareUrl(`/artist/${props.slug}`, { score }) };
}

export function buildHigherLowerShare(props: {
  mode: "daily" | "unlimited";
  puzzleNumber?: number;
  streak: number;
  results: boolean[];
  /** Daily only: consecutive days played, today included. */
  dayStreak?: number;
}): SharePayload {
  const heading =
    props.mode === "daily"
      ? `Top Songs Daily #${props.puzzleNumber}`
      : "Top Songs: Higher or Lower";

  const text = [
    heading,
    `Streak: ${props.streak}`,
    resultGrid(props.results),
    // Leave out a streak of one day.
    props.dayStreak && props.dayStreak >= 2 ? `🔥 ${props.dayStreak}-day streak` : null,
    props.mode === "daily" ? "Same puzzle for everyone. Can you beat me?" : "Can you beat me?",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    text,
    url: shareUrl(props.mode === "daily" ? "/daily" : "/higher-lower", {
      score: props.streak,
      puzzleNumber: props.mode === "daily" ? props.puzzleNumber : undefined,
    }),
  };
}

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    // The clipboard API failed, for example in an older browser. The older
    // copy command usually still works.
    try {
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}

/**
 * Opens the share sheet on touch devices and copies to the clipboard
 * everywhere else. Returns how it was shared, or null if the player closed the
 * sheet or copying failed.
 */
export async function shareResult(
  payload: SharePayload,
): Promise<"native" | "clipboard" | null> {
  const isTouch = window.matchMedia("(pointer: coarse)").matches;

  if (isTouch && typeof navigator.share === "function") {
    try {
      // Pass the URL separately so the receiving app can show a link preview.
      await navigator.share({ text: payload.text, url: payload.url });
      return "native";
    } catch (error) {
      // The player closed the sheet. Any other error falls back to copying.
      if (error instanceof DOMException && error.name === "AbortError") {
        return null;
      }
    }
  }

  const copied = await copyText(`${payload.text}\n${payload.url}`);
  return copied ? "clipboard" : null;
}
