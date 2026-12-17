"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Check, RotateCcw, Share2, X } from "lucide-react";
import type { HLTrack } from "@/lib/higherLower";
import { formatStreams, spotifyImage } from "@/lib/format";
import { buildHigherLowerShare, resultGrid, shareResult } from "@/lib/share";
import { DAILY_KEY_PREFIX, getDailyStats } from "@/lib/dailyStats";
import DailyStatsPanel from "@/components/DailyStatsPanel";
import {
  trackHigherLowerEnd,
  trackHigherLowerLoaded,
  trackHigherLowerStart,
  trackShare,
  trackChallengeResult,
} from "@/lib/analytics";
import { compareToChallenge, readChallenge, type Challenge } from "@/lib/challenge";
import ChallengeBanner from "@/components/ChallengeBanner";
import { useHydrated } from "@/lib/useHydrated";

type Status = "playing" | "revealed" | "over";

interface Props {
  mode: "daily" | "unlimited";
  chain: HLTrack[];
  /** Daily only: the puzzle number, shown in the share text. */
  puzzleNumber?: number;
  /** Daily only: the UTC date, used to allow one attempt a day. */
  dayKey?: string;
}

interface StoredResult {
  streak: number;
  results: boolean[];
}

/** A daily already played in this browser, or null. */
function readStoredResult(storageKey: string): StoredResult | null {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? (JSON.parse(raw) as StoredResult) : null;
  } catch {
    // Storage blocked or corrupt. Let them play.
    return null;
  }
}

export default function HigherLowerGame({
  mode,
  chain: initialChain,
  puzzleNumber,
  dayKey,
}: Props) {
  const [chain, setChain] = useState(initialChain);
  const [index, setIndex] = useState(0);
  const [liveStreak, setStreak] = useState(0);
  const [liveResults, setResults] = useState<boolean[]>([]);
  const [liveStatus, setStatus] = useState<Status>("playing");
  const [lastGuessRight, setLastGuessRight] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // The daily allows one attempt. If today's is already played, show the
  // result instead of the game. It is only stored in localStorage, so it is
  // easy to get round, which is fine for a casual game.
  const storageKey = dayKey ? `${DAILY_KEY_PREFIX}${dayKey}` : null;
  const ready = useHydrated();
  // Read once, after hydration. Finishing today's game writes the same key,
  // but that game was played here, so it must not count as restored.
  const restored = useMemo(
    () => (ready && storageKey ? readStoredResult(storageKey) : null),
    [ready, storageKey],
  );
  const status: Status = restored ? "over" : liveStatus;
  const streak = restored ? restored.streak : liveStreak;
  const results = restored ? restored.results : liveResults;

  // Unlimited gets an empty chain so its page can be static. Fetch the first
  // run on mount.
  useEffect(() => {
    if (mode !== "unlimited" || chain.length > 0) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/higher-lower?length=25");
        if (!res.ok) return;
        const data: { chain: HLTrack[] } = await res.json();
        if (!cancelled) setChain(data.chain);
      } catch {
        // Leave the loading state showing. Reloading the page fixes it.
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (ready) {
      trackHigherLowerLoaded({ mode, puzzleNumber, alreadyPlayed: !!restored });
    }
    // Once, when the stored result has been checked. This is a load, not a
    // start: hl_start fires on the first guess.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // A friend's score from a shared link. Daily links only count on the same
  // puzzle. The query string is only read in the browser; see lib/challenge.ts.
  const challenge = useMemo<Challenge | null>(
    () =>
      ready
        ? readChallenge({
            max: mode === "daily" ? initialChain.length - 1 : 1000,
            puzzleNumber: mode === "daily" ? puzzleNumber : undefined,
          })
        : null,
    [ready, mode, initialChain.length, puzzleNumber],
  );
  const challengeTracked = useRef(false);

  useEffect(() => {
    // A daily finished before this visit is not a response to the challenge,
    // so it is shown but not tracked.
    if (status !== "over" || restored || !challenge || challengeTracked.current) return;
    challengeTracked.current = true;
    trackChallengeResult({
      mode: mode === "daily" ? "daily" : "higher-lower",
      score: streak,
      challengeScore: challenge.score,
      outcome: compareToChallenge(streak, challenge),
    });
  }, [status, restored, challenge, streak, mode]);

  const challengeSubject = mode === "daily" ? `Daily #${puzzleNumber}` : "Higher or Lower";
  const formatStreak = (n: number) => `a streak of ${n}`;

  const known = chain[index];
  const unknown = chain[index + 1];

  const finish = useCallback(
    (finalStreak: number, finalResults: boolean[]) => {
      setStatus("over");
      // Save first, so today counts in the day streak we send.
      if (storageKey) {
        try {
          localStorage.setItem(
            storageKey,
            JSON.stringify({ streak: finalStreak, results: finalResults }),
          );
        } catch {
          // The result is not saved. Nothing else to do.
        }
      }
      trackHigherLowerEnd({
        mode,
        streak: finalStreak,
        puzzleNumber,
        dayStreak:
          mode === "daily" ? getDailyStats(chain.length - 1).currentStreak : undefined,
      });
    },
    [mode, puzzleNumber, storageKey, chain.length],
  );

  const guess = (direction: "higher" | "lower") => {
    if (status !== "playing" || !unknown) return;

    if (results.length === 0) trackHigherLowerStart({ mode, puzzleNumber });

    const actuallyHigher = unknown.streams >= known.streams;
    const correct = direction === "higher" ? actuallyHigher : !actuallyHigher;

    const nextResults = [...results, correct];
    setResults(nextResults);
    setLastGuessRight(correct);
    setStatus("revealed");

    if (!correct) {
      // Show the answer for a moment before the game-over card.
      window.setTimeout(() => finish(streak, nextResults), 1400);
      return;
    }

    const nextStreak = streak + 1;
    setStreak(nextStreak);

    window.setTimeout(() => {
      // The daily has a fixed length. Getting to the end is a win.
      if (mode === "daily" && index + 2 >= chain.length) {
        finish(nextStreak, nextResults);
        return;
      }

      // Fetch more tracks well before running out. If a slow request left no
      // next track, the buttons would do nothing.
      if (mode === "unlimited" && chain.length - (index + 1) <= 8) {
        void extendChain();
      }

      setIndex((i) => i + 1);
      setStatus("playing");
    }, 900);
  };

  const extendChain = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetch("/api/higher-lower?length=25");
      if (res.ok) {
        const data: { chain: HLTrack[] } = await res.json();
        // Drop the new chain's first track. The current track carries on.
        setChain((c) => [...c, ...data.chain.slice(1)]);
      }
    } catch {
      // No more tracks. The run ends here.
    } finally {
      setLoadingMore(false);
    }
  };

  const handleShare = async () => {
    const method = await shareResult(
      buildHigherLowerShare({
        mode,
        puzzleNumber,
        streak,
        results,
        dayStreak:
          mode === "daily" ? getDailyStats(chain.length - 1).currentStreak : undefined,
      }),
    );
    if (!method) return;

    const shareMode = mode === "daily" ? "daily" : "higher-lower";
    trackShare(shareMode, method, { mode: shareMode, score: streak });
    if (method === "clipboard") {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const playAgain = () => {
    window.location.reload();
  };

  // Shown while the first tracks load, or if a run gets ahead of the fetch.
  if (!ready || ((!known || !unknown) && status !== "over")) {
    return (
      <div className="card p-8 text-center space-y-2">
        <div className="h-6 w-32 mx-auto bg-bg-tertiary rounded animate-pulse" />
        <p className="text-xs text-text-faint font-sans">Loading tracks...</p>
      </div>
    );
  }

  // --- game over ---
  if (status === "over") {
    return (
      <div className="card p-6 sm:p-8 space-y-5 text-center">
        {challenge && (
          <ChallengeBanner
            challenge={challenge}
            format={formatStreak}
            subject={challengeSubject}
            finalScore={streak}
          />
        )}

        <div>
          <p className="text-sm text-text-muted font-sans">
            {restored
              ? `You already played Daily #${puzzleNumber}`
              : mode === "daily"
                ? `Daily #${puzzleNumber}`
                : "Run over"}
          </p>
          <p className="font-display text-5xl font-extrabold text-text-primary mt-1">
            {streak}
          </p>
          <p className="text-sm text-text-muted font-sans">
            {streak === 1 ? "correct call" : "correct calls in a row"}
          </p>
        </div>

        {results.length > 0 && (
          <p className="text-2xl tracking-widest break-all">
            {resultGrid(results)}
          </p>
        )}

        <div className="flex items-center justify-center gap-3">
          <button onClick={handleShare} className="btn-primary text-sm">
            {copied ? (
              <span className="inline-flex items-center gap-2">
                <Check className="w-4 h-4" /> Copied
              </span>
            ) : (
              <span className="inline-flex items-center gap-2">
                <Share2 className="w-4 h-4" /> Share
              </span>
            )}
          </button>

          {mode === "unlimited" ? (
            <button onClick={playAgain} className="btn-secondary text-sm">
              <span className="inline-flex items-center gap-2">
                <RotateCcw className="w-4 h-4" /> Play again
              </span>
            </button>
          ) : (
            <Link prefetch={false} href="/higher-lower" className="btn-secondary text-sm">
              Keep playing
            </Link>
          )}
        </div>

        {mode === "daily" && (
          <DailyStatsPanel todayScore={streak} maxScore={chain.length - 1} />
        )}

        {mode === "daily" && (
          <p className="text-xs text-text-faint font-sans">
            While you wait,{" "}
            <Link prefetch={false}
              href="/higher-lower"
              className="underline underline-offset-2 text-mustard dark:text-mint"
            >
              play unlimited
            </Link>
            .
          </p>
        )}
      </div>
    );
  }

  // --- playing ---
  return (
    <div className="space-y-3">
      {challenge && (
        <ChallengeBanner
          challenge={challenge}
          format={formatStreak}
          subject={challengeSubject}
        />
      )}

      <div className="flex items-center justify-between px-1">
        <p className="text-xs uppercase tracking-wide text-text-muted font-sans font-medium">
          {mode === "daily" ? `Daily #${puzzleNumber}` : "Unlimited"}
        </p>
        <p className="text-sm font-sans font-semibold text-text-primary tabular-nums">
          Streak {streak}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <TrackCard track={known} revealed />
        <TrackCard
          track={unknown}
          revealed={status === "revealed"}
          outcome={status === "revealed" ? lastGuessRight : undefined}
        />
      </div>

      <div className="flex items-center justify-center gap-3 pt-1">
        <button
          onClick={() => guess("higher")}
          disabled={status !== "playing"}
          className="btn-primary inline-flex items-center gap-2 disabled:opacity-50"
        >
          <ArrowUp className="w-4 h-4" />
          Higher
        </button>
        <button
          onClick={() => guess("lower")}
          disabled={status !== "playing"}
          className="btn-secondary inline-flex items-center gap-2 disabled:opacity-50"
        >
          <ArrowDown className="w-4 h-4" />
          Lower
        </button>
      </div>

      <p className="text-xs text-center text-text-faint font-sans">
        Does <span className="text-text-secondary">{unknown?.title}</span> have
        more or fewer Spotify streams than{" "}
        <span className="text-text-secondary">{known?.title}</span>?
      </p>
    </div>
  );
}

function TrackCard({
  track,
  revealed,
  outcome,
}: {
  track?: HLTrack;
  revealed: boolean;
  outcome?: boolean;
}) {
  if (!track) return <div className="card p-5 h-40" />;

  return (
    <div
      className="card p-5 flex flex-col items-center text-center gap-2 min-h-40"
      style={
        outcome === undefined
          ? undefined
          : {
              borderColor: outcome
                ? "var(--raw-sage-dark)"
                : "var(--raw-error-dark)",
            }
      }
    >
      {track.imageUrl && (
        <img
          src={spotifyImage(track.imageUrl)}
          alt={track.artist}
          width={48}
          height={48}
          className="w-12 h-12 rounded-full object-cover"
        />
      )}
      <p className="font-display font-bold text-text-primary leading-tight">
        {track.title}
      </p>
      <p className="text-xs text-text-muted font-sans">{track.artist}</p>

      {revealed ? (
        <p className="mt-auto font-display text-lg font-extrabold text-mustard dark:text-mint tabular-nums">
          {formatStreams(track.streams)}
        </p>
      ) : (
        <p className="mt-auto text-2xl text-text-faint">?</p>
      )}

      {outcome !== undefined && (
        <span
          className={`text-xs font-sans font-semibold ${outcome ? "text-sage-dark" : "text-error-dark"}`}
        >
          {outcome ? (
            <span className="inline-flex items-center gap-1">
              <Check className="w-3 h-3" /> Correct
            </span>
          ) : (
            <span className="inline-flex items-center gap-1">
              <X className="w-3 h-3" /> Wrong
            </span>
          )}
        </span>
      )}
    </div>
  );
}
