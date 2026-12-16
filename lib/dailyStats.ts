/**
 * Daily challenge stats: games played, day streak, best streak and the spread
 * of scores, worked out from results already saved in this browser.
 *
 * A day streak is the main reason people come back to a daily game. Nothing
 * new is stored for it. HigherLowerGame already saves each daily result under
 * `topsongs-daily-YYYY-MM-DD` to lock the single attempt, so the history is
 * already there, and players who started before this existed keep their
 * streak.
 *
 * Kept free of data imports, like format.ts and share.ts: this runs in client
 * components, and lib/higherLower.ts pulls in the artist snapshot.
 */

export const DAILY_KEY_PREFIX = "topsongs-daily-";

/** Mirrors todayKey() in lib/higherLower.ts: the daily rolls over at UTC midnight. */
export function utcDayKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function previousDayKey(dayKey: string): string {
  return utcDayKey(new Date(Date.parse(dayKey) - 86_400_000));
}

export interface DailyStats {
  played: number;
  /**
   * Consecutive days played up to today, or up to yesterday if today is not
   * played yet: a streak is not broken until the day it could have been kept
   * is over.
   */
  currentStreak: number;
  bestStreak: number;
  playedToday: boolean;
  /** Mean correct calls per daily, one decimal place. */
  averageScore: number;
  /** How many dailies ended on each score, index = score. */
  scoreCounts: number[];
}

/** Collects every saved daily result as dayKey to score. */
export function readDailyResults(): Map<string, number> {
  const results = new Map<string, number>();
  if (typeof window === "undefined") return results;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(DAILY_KEY_PREFIX)) continue;
      const dayKey = key.slice(DAILY_KEY_PREFIX.length);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) continue;
      const parsed = JSON.parse(localStorage.getItem(key) ?? "null");
      if (parsed && typeof parsed.streak === "number") {
        results.set(dayKey, parsed.streak);
      }
    }
  } catch {
    // Storage blocked or a corrupt entry. Stats are a nicety; show what we have.
  }
  return results;
}

export function computeDailyStats(
  results: Map<string, number>,
  today: string = utcDayKey(),
  maxScore = 15,
): DailyStats {
  const scoreCounts = Array.from({ length: maxScore + 1 }, () => 0);
  let total = 0;
  results.forEach((score) => {
    scoreCounts[Math.min(Math.max(score, 0), maxScore)] += 1;
    total += score;
  });

  const playedToday = results.has(today);

  let currentStreak = 0;
  let day = playedToday ? today : previousDayKey(today);
  while (results.has(day)) {
    currentStreak += 1;
    day = previousDayKey(day);
  }

  let bestStreak = 0;
  let run = 0;
  let last: string | null = null;
  for (const key of Array.from(results.keys()).sort()) {
    run = last && previousDayKey(key) === last ? run + 1 : 1;
    bestStreak = Math.max(bestStreak, run);
    last = key;
  }

  return {
    played: results.size,
    currentStreak,
    bestStreak,
    playedToday,
    averageScore: results.size ? Math.round((total / results.size) * 10) / 10 : 0,
    scoreCounts,
  };
}

export function getDailyStats(maxScore = 15): DailyStats {
  return computeDailyStats(readDailyResults(), utcDayKey(), maxScore);
}

/** Milliseconds until the next daily, at 00:00 UTC. */
export function msUntilNextDaily(now: number = Date.now()): number {
  const d = new Date(now);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  return next - now;
}

export function formatCountdown(ms: number): string {
  const totalMinutes = Math.max(0, Math.ceil(ms / 60_000));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
