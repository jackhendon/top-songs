import {
  SHARE_PUZZLE_PARAM,
  SHARE_REF_PARAM,
  SHARE_REF_VALUE,
  SHARE_SCORE_PARAM,
} from "./share";

/**
 * Challenge links: a shared result carries the sender's score, so whoever opens
 * it plays against a number rather than just landing on a game.
 *
 * Read in the browser after mount, never on the server. Artist pages and
 * /higher-lower are static, and reading the query string server-side would
 * make every one of them render per request.
 *
 * Kept free of data imports for the same reason as share.ts.
 */

export interface Challenge {
  /** The sender's score: slots guessed (quiz) or streak (higher/lower). */
  score: number;
}

export type ChallengeOutcome = "beat" | "tied" | "lost";

/**
 * The challenge in the current URL, or null. Anything malformed or out of
 * range is ignored rather than shown: the number is user-editable, and a
 * challenge of 9999 would just read as broken.
 *
 * For the daily, a link from another day's puzzle is not a challenge on
 * today's, so `puzzleNumber` must match.
 */
export function readChallenge(opts: {
  max: number;
  puzzleNumber?: number;
}): Challenge | null {
  if (typeof window === "undefined") return null;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get(SHARE_REF_PARAM) !== SHARE_REF_VALUE) return null;

    const raw = params.get(SHARE_SCORE_PARAM);
    if (raw === null || !/^\d{1,4}$/.test(raw)) return null;
    const score = Number(raw);
    if (score > opts.max) return null;

    if (opts.puzzleNumber !== undefined) {
      if (params.get(SHARE_PUZZLE_PARAM) !== String(opts.puzzleNumber)) return null;
    }
    return { score };
  } catch {
    return null;
  }
}

export function compareToChallenge(
  yourScore: number,
  challenge: Challenge,
): ChallengeOutcome {
  if (yourScore > challenge.score) return "beat";
  if (yourScore === challenge.score) return "tied";
  return "lost";
}
