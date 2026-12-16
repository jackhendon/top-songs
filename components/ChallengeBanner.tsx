"use client";

import { Swords, Trophy } from "lucide-react";
import {
  compareToChallenge,
  type Challenge,
  type ChallengeOutcome,
} from "@/lib/challenge";

/**
 * The opponent's score for someone who arrived from a shared result. Before and
 * during the game it sets the target; once the game is over it says who won.
 */
export default function ChallengeBanner({
  challenge,
  format,
  subject,
  finalScore,
}: {
  challenge: Challenge;
  /** How a score reads, for example "7/10" or "a streak of 7". */
  format: (score: number) => string;
  /** What was played, for example "Drake" or "Daily #114". */
  subject: string;
  /** Set once the game is over. */
  finalScore?: number;
}) {
  if (finalScore === undefined) {
    return (
      <div className="card px-4 py-3 flex items-center gap-3 border-mustard dark:border-mint">
        <Swords className="w-5 h-5 shrink-0 text-mustard dark:text-mint" />
        <p className="text-sm font-sans text-text-primary">
          Your friend got{" "}
          <span className="font-semibold">{format(challenge.score)}</span> on{" "}
          {subject}. Can you beat it?
        </p>
      </div>
    );
  }

  const outcome = compareToChallenge(finalScore, challenge);
  const headline: Record<ChallengeOutcome, string> = {
    beat: "You beat your friend!",
    tied: "Dead heat.",
    lost: "Your friend wins this one.",
  };

  return (
    <div className="card px-4 py-3 flex items-center gap-3 border-mustard dark:border-mint text-left">
      <Trophy className="w-5 h-5 shrink-0 text-mustard dark:text-mint" />
      <p className="text-sm font-sans text-text-primary">
        <span className="font-semibold">{headline[outcome]}</span> You got{" "}
        {format(finalScore)}, they got {format(challenge.score)}.
      </p>
    </div>
  );
}
