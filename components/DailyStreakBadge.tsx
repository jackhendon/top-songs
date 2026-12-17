"use client";

import { useMemo } from "react";
import { Check, Flame } from "lucide-react";
import { getDailyStats } from "@/lib/dailyStats";
import { useHydrated } from "@/lib/useHydrated";

/**
 * One line on the homepage daily card for anyone who has played before: done
 * for today, or a streak that is still waiting to be kept. Renders nothing for
 * new visitors, and nothing on the server, so the cached page stays the same
 * for everyone.
 */
export default function DailyStreakBadge() {
  const hydrated = useHydrated();
  const stats = useMemo(() => (hydrated ? getDailyStats() : null), [hydrated]);

  if (!stats || stats.played === 0) return null;

  if (stats.playedToday) {
    return (
      <span className="mt-2 inline-flex items-center gap-1 text-xs font-sans font-semibold text-sage-dark">
        <Check className="w-3.5 h-3.5" />
        Played today
        {stats.currentStreak >= 2 && `, ${stats.currentStreak}-day streak`}
      </span>
    );
  }

  return (
    <span className="mt-2 inline-flex items-center gap-1 text-xs font-sans font-semibold text-mustard dark:text-mint">
      <Flame className="w-3.5 h-3.5" />
      {stats.currentStreak >= 1
        ? `Keep your ${stats.currentStreak}-day streak going`
        : "Today's puzzle is waiting"}
    </span>
  );
}
