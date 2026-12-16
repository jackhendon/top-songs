"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useGameStore, getHintsUsed } from "@/lib/gameStore";
import {
  trackGameAbandoned,
  trackModeSwitch,
  trackNextArtist,
  trackShare,
  trackChallengeResult,
} from "@/lib/analytics";
import { compareToChallenge, readChallenge, type Challenge } from "@/lib/challenge";
import ChallengeBanner from "./ChallengeBanner";
import { useHydrated } from "@/lib/useHydrated";
import { formatTime, possessive, pluralize, spotifyImage } from "@/lib/format";
import { buildQuizShare, shareResult } from "@/lib/share";
import { Check, Clock, ExternalLink, Flag, Hash, Lightbulb, Music2, RotateCcw, Share2, TrendingUp, Trophy } from "lucide-react";
import SlotCard from "./SlotCard";
import OverflowList from "./OverflowList";
import GuessInput from "./GuessInput";

interface GameBoardProps {
  /** The artist page this game lives on, so a shared result links back to it. */
  slug: string;
  onPlayAgain: () => void;
  /** Suggestions for the end-of-game screen. Server-provided; see ArtistGame. */
  relatedArtists?: { slug: string; name: string }[];
}

export default function GameBoard({
  slug,
  onPlayAgain,
  relatedArtists,
}: GameBoardProps) {
  const {
    artistName,
    artistId,
    artistImage,
    topTen,
    revealedIndices,
    guessedIndices,
    overflowSongs,
    totalGuesses,
    gameStartedAt,
    isGameWon,
    isGaveUp,
    hintLevels,
    giveUp,
    revealHint,
  } = useGameStore();

  const score = guessedIndices.size;
  const hintsUsed = getHintsUsed(hintLevels);
  const gameOver = isGameWon || isGaveUp;

  // The query string is only read in the browser; see lib/challenge.ts.
  const hydrated = useHydrated();
  const challenge = useMemo<Challenge | null>(
    () => (hydrated ? readChallenge({ max: 10 }) : null),
    [hydrated],
  );
  const challengeTracked = useRef(false);

  useEffect(() => {
    if (!gameOver || !challenge || challengeTracked.current) return;
    challengeTracked.current = true;
    trackChallengeResult({
      mode: "quiz",
      score,
      challengeScore: challenge.score,
      outcome: compareToChallenge(score, challenge),
    });
  }, [gameOver, challenge, score]);

  const [confirmingGiveUp, setConfirmingGiveUp] = useState(false);
  const [copied, setCopied] = useState(false);
  const [elapsed, setElapsed] = useState(() =>
    gameStartedAt && !gameOver ? Math.floor((Date.now() - gameStartedAt) / 1000) : 0,
  );

  useEffect(() => {
    if (!gameStartedAt || gameOver) return;
    const id = setInterval(() => {
      setElapsed(Math.floor((Date.now() - gameStartedAt) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [gameStartedAt, gameOver]);

  useEffect(() => {
    return () => {
      const state = useGameStore.getState();
      if (!state.isGameWon && !state.isGaveUp && state.totalGuesses > 0) {
        trackGameAbandoned({
          artistName: state.artistName,
          guessesUsed: state.totalGuesses,
          slotsRevealed: state.revealedIndices.size,
        });
      }
    };
  }, []);

  const handleGiveUp = () => {
    if (!confirmingGiveUp) {
      setConfirmingGiveUp(true);
      return;
    }
    giveUp();
    setConfirmingGiveUp(false);
  };

  const handleShare = async () => {
    const payload = buildQuizShare({
      artistName,
      slug,
      guessed: Array.from({ length: 10 }, (_, i) => guessedIndices.has(i)),
      totalGuesses,
      hintsUsed,
      elapsedSeconds: elapsed,
    });

    const method = await shareResult(payload);
    if (!method) return;

    trackShare(artistName, method, { mode: "quiz", score });
    if (method === "clipboard") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const kworbUrl = `https://kworb.net/spotify/artist/${artistId}_songs.html`;
  // 40px slot, so ask Spotify for its 160px file rather than the 640px default.
  const artistImageUrl = spotifyImage(artistImage);

  return (
    <div className="space-y-3">
      {challenge && (
        <ChallengeBanner
          challenge={challenge}
          format={(n) => `${n}/10`}
          subject={artistName}
          finalScore={gameOver ? score : undefined}
        />
      )}

      {/* Now Playing Header - compact */}
      <div className="flex items-center gap-3 px-1">
        {artistImage && (
          <img
            src={artistImageUrl}
            alt={artistName}
            width={40}
            height={40}
            className="w-10 h-10 rounded-full object-cover shrink-0"
            style={{ border: "2px solid var(--raw-card-border)" }}
          />
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <Music2 className="w-3.5 h-3.5 text-mustard dark:text-mint shrink-0" />
            <span className="text-xs uppercase tracking-wide text-text-muted font-sans font-medium">
              Now Playing
            </span>
          </div>
          <p className="font-display text-lg font-bold text-text-primary truncate">
            {artistName}
          </p>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="flex items-center gap-3 px-1">
        <div className="flex items-center gap-1.5">
          <Trophy className="w-3.5 h-3.5 text-mustard dark:text-mint" />
          <span className="font-sans font-semibold text-sm text-text-primary">
            {score}/10
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Hash className="w-3.5 h-3.5 text-text-muted" />
          <span className="font-sans text-sm text-text-muted">
            {totalGuesses} {pluralize(totalGuesses, "guess", "guesses")}
          </span>
        </div>
        {hintsUsed > 0 && (
          <div className="flex items-center gap-1.5">
            <Lightbulb className="w-3.5 h-3.5 text-text-muted" />
            <span className="font-sans text-sm text-text-muted">
              {hintsUsed} {pluralize(hintsUsed, "hint")}
            </span>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-text-muted" />
          <span className="font-sans text-sm text-text-muted tabular-nums">
            {formatTime(elapsed)}
          </span>
        </div>
        {!gameOver && (
          <button
            onClick={handleGiveUp}
            onBlur={() => setConfirmingGiveUp(false)}
            className="ml-auto inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-500 dark:text-red-400 dark:hover:text-red-300 transition-colors cursor-pointer font-sans"
          >
            <Flag className="w-3 h-3" />
            {confirmingGiveUp ? "Are you sure?" : "Give up"}
          </button>
        )}
      </div>

      {/* Progress Bar */}
      <div className="h-2 bg-bg-tertiary rounded-full overflow-hidden border border-card-border">
        <div
          className="h-full bg-sage rounded-full transition-all duration-500 ease-out"
          style={{ width: `${(score / 10) * 100}%` }}
        />
      </div>

      {/* Guess Input / Victory / Give Up state */}
      {gameOver ? (
        <div className="space-y-3">
          <div className="card p-5 text-center space-y-3 fade-in">
            <div className="flex justify-center">
              <div
                className={`w-14 h-14 rounded-full border-3 flex items-center justify-center ${
                  isGameWon && !isGaveUp
                    ? "bg-mustard/20 dark:bg-mint/20 border-mustard dark:border-mint"
                    : "bg-bg-tertiary border-card-border"
                }`}
              >
                {isGameWon && !isGaveUp ? (
                  <Trophy className="w-7 h-7 text-mustard dark:text-mint" />
                ) : (
                  <Flag className="w-7 h-7 text-text-muted" />
                )}
              </div>
            </div>
            <div>
              <h3 className="font-display text-2xl font-extrabold text-text-primary tracking-[-0.04em]">
                {isGameWon && !isGaveUp ? "Congratulations!" : "Nice try!"}
              </h3>
              <p className="text-sm text-text-muted font-sans mt-1">
                {isGameWon && !isGaveUp ? (
                  <>
                    You guessed all of{" "}
                    <span className="font-semibold text-mustard dark:text-mint">
                      {possessive(artistName)}
                    </span>{" "}
                    top 10 songs in {totalGuesses}{" "}
                    {pluralize(totalGuesses, "try", "tries")}
                    {hintsUsed > 0 && (
                      <>
                        {" "}
                        with {hintsUsed} {pluralize(hintsUsed, "hint")}
                      </>
                    )}
                    {elapsed > 0 && <> in {formatTime(elapsed)}</>}!
                  </>
                ) : (
                  <>
                    You got {score} of{" "}
                    <span className="font-semibold text-mustard dark:text-mint">
                      {possessive(artistName)}
                    </span>{" "}
                    top 10 songs in {totalGuesses}{" "}
                    {pluralize(totalGuesses, "guess", "guesses")}
                    {hintsUsed > 0 && (
                      <>
                        {" "}
                        using {hintsUsed} {pluralize(hintsUsed, "hint")}
                      </>
                    )}
                    {elapsed > 0 && <> in {formatTime(elapsed)}</>}.
                  </>
                )}
              </p>
            </div>

            {/* Results grid */}
            <div className="flex flex-col gap-1.5 pt-1">
              {[0, 5].map((offset) => (
                <div key={offset} className="flex gap-1.5 justify-center">
                  {Array.from({ length: 5 }, (_, i) => {
                    const idx = offset + i;
                    const guessed = guessedIndices.has(idx);
                    return (
                      <div
                        key={idx}
                        title={`#${idx + 1}`}
                        className={`w-10 h-10 rounded flex items-center justify-center text-xs font-bold font-sans transition-colors ${
                          guessed
                            ? "bg-sage-dark text-white"
                            : "bg-bg-tertiary text-text-faint border border-card-border"
                        }`}
                      >
                        {idx + 1}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-2 flex flex-col items-center">
            {/* Share leads. Replaying an artist whose answers are now on screen
                is the weaker next step, and sharing is the only route by which
                one player brings another. */}
            <div className="flex items-center gap-3">
              <button
                onClick={handleShare}
                className="btn-primary inline-flex items-center gap-1.5 sm:gap-2 cursor-pointer text-sm sm:text-base !px-4 !py-2 sm:!px-6 sm:!py-3 whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" />
                    {score <= 5 ? "Challenge a Friend" : "Share Result"}
                  </>
                )}
              </button>
              <button
                onClick={onPlayAgain}
                className="btn-secondary inline-flex items-center gap-1.5 sm:gap-2 cursor-pointer text-sm sm:text-base !px-4 !py-2 sm:!px-6 sm:!py-3 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                Play Again
              </button>
            </div>
            <p className="text-xs text-center text-text-muted font-sans">
              {score <= 5
                ? `Know someone who thinks they know ${artistName}? Send them this one.`
                : `Think you're the biggest ${artistName} fan of your friends? Send them your score to beat.`}
            </p>

            {/* A different game for whoever just struggled. Scores here are
                bimodal: 49% get 10/10, 12% get zero, and the low scorers did
                not fail at the game so much as not know the artist. Sending
                them to another artist is offering more of what just did not
                work. Higher/lower needs no recall, so it is the one exit that
                suits them. */}
            {score <= 5 && (
              <Link prefetch={false}
                href="/higher-lower"
                onClick={() => trackModeSwitch({ from: artistName, score })}
                className="w-full card p-4 flex items-center gap-3 hover:border-mustard dark:hover:border-mint transition-colors text-left"
              >
                <TrendingUp className="w-5 h-5 text-sage-dark shrink-0" />
                <span>
                  <span className="block text-sm font-sans font-semibold text-text-primary">
                    Not your artist? Try Higher or Lower
                  </span>
                  <span className="block text-xs text-text-muted font-sans">
                    No song titles to remember. Just guess which track has more
                    streams.
                  </span>
                </span>
              </Link>
            )}

            {/* Onward route. Finishing a round and stopping is where players
                are lost: only 17% of those who finish one game go on to a
                second artist, but almost everyone who reaches a second keeps
                playing. Before this, the only exits were replaying the same
                artist or going back to the homepage. */}
            {relatedArtists && relatedArtists.length > 0 && (
              <div className="w-full pt-4 mt-2 border-t border-card-border space-y-2">
                <p className="text-sm font-sans font-semibold text-text-primary text-center">
                  Try another artist
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {relatedArtists.slice(0, 6).map(({ slug, name }) => (
                    <Link prefetch={false}
                      key={slug}
                      href={`/artist/${slug}`}
                      onClick={() =>
                        trackNextArtist({
                          fromArtist: artistName,
                          toSlug: slug,
                          outcome: isGameWon && !isGaveUp ? "won" : "gave_up",
                        })
                      }
                      className="artist-card text-sm text-center"
                    >
                      {name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <GuessInput />
      )}

      {/* Top 10 Grid - 2 columns on desktop, column-first ordering */}
      <div className="grid grid-cols-1 md:grid-cols-2 md:grid-rows-5 md:[grid-auto-flow:column] gap-2">
        {topTen.map((song, index) => (
          <SlotCard
            key={index}
            rank={index + 1}
            song={song}
            isRevealed={revealedIndices.has(index)}
            isGuessed={guessedIndices.has(index)}
            hintLevel={hintLevels.get(index) ?? 0}
            onRevealHint={() => revealHint(index)}
            gameOver={gameOver}
          />
        ))}
      </div>

      {/* Overflow/Honorable Mentions */}
      <OverflowList songs={overflowSongs} />

      {/* Kworb stats link */}
      {gameOver && (
        <div className="flex justify-center">
          <a
            href={kworbUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-text-faint hover:text-text-muted transition-colors font-sans"
          >
            View full stats on Kworb
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}
    </div>
  );
}
