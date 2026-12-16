import {
  SHARE_PUZZLE_PARAM,
  SHARE_REF_PARAM,
  SHARE_REF_VALUE,
  SHARE_SCORE_PARAM,
} from "./share";

/**
 * Challenge links. A shared result includes the sender's score, so the person
 * who opens it has a score to beat.
 *
 * Only read in the browser. Artist pages and /higher-lower are static, and
 * reading the query string on the server would render them on every request.
 *
 * No data imports, for the same reason as share.ts.
 */

export interface Challenge {
  /** The sender's score: slots guessed (quiz) or streak (higher/lower). */
  score: number;
}

export type ChallengeOutcome = "beat" | "tied" | "lost";

/**
 * The challenge in the current URL, or null. Bad or out-of-range scores are
 * ignored, since anyone can edit the URL.
 *
 * For the daily, `puzzleNumber` must match, because a link to another day's
 * puzzle is not a challenge on today's.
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
