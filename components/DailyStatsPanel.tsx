"use client";

import { useEffect, useState } from "react";
import { Flame } from "lucide-react";
import {
  formatCountdown,
  getDailyStats,
  msUntilNextDaily,
  type DailyStats,
} from "@/lib/dailyStats";

/** Score bands for the chart. Sixteen single-score bars would be unreadable. */
const BANDS: { label: string; from: number; to: number }[] = [
  { label: "0-2", from: 0, to: 2 },
  { label: "3-5", from: 3, to: 5 },
  { label: "6-8", from: 6, to: 8 },
  { label: "9-11", from: 9, to: 11 },
  { label: "12-14", from: 12, to: 14 },
  { label: "15", from: 15, to: 15 },
];

/**
 * Shown under a finished daily: streak, totals, how today's score compares with
 * the player's own history, and when the next one lands. Everything comes from
 * this browser's saved results, so it is read after mount, never on the server.
 */
export default function DailyStatsPanel({
  todayScore,
  maxScore,
}: {
  todayScore: number;
  maxScore: number;
}) {
  const [stats, setStats] = useState<DailyStats | null>(null);
  const [msLeft, setMsLeft] = useState<number | null>(null);

  useEffect(() => {
    // Reads localStorage, which only exists after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStats(getDailyStats(maxScore));
    setMsLeft(msUntilNextDaily());
    const id = window.setInterval(() => setMsLeft(msUntilNextDaily()), 30_000);
    return () => window.clearInterval(id);
  }, [maxScore]);

  if (!stats || stats.played === 0) return null;

  const bandCounts = BANDS.map((band) =>
    stats.scoreCounts
      .slice(band.from, band.to + 1)
      .reduce((sum, n) => sum + n, 0),
  );
  const tallest = Math.max(1, ...bandCounts);

  return (
    <div className="space-y-4 text-left">
      {stats.currentStreak >= 2 && (
        <p className="flex items-center justify-center gap-1.5 text-sm font-sans font-semibold text-mustard dark:text-mint">
          <Flame className="w-4 h-4" />
          {stats.currentStreak}-day streak
        </p>
      )}

      <dl className="grid grid-cols-4 gap-2 text-center">
        {[
          { label: "Played", value: stats.played },
          { label: "Day streak", value: stats.currentStreak },
          { label: "Best streak", value: stats.bestStreak },
          { label: "Avg score", value: stats.averageScore },
        ].map(({ label, value }) => (
          <div key={label}>
            <dd className="font-display text-xl font-extrabold text-text-primary tabular-nums">
              {value}
            </dd>
            <dt className="text-[11px] leading-tight text-text-muted font-sans">
              {label}
            </dt>
          </div>
        ))}
      </dl>

      <div className="space-y-1">
        <p className="text-xs uppercase tracking-wide text-text-muted font-sans font-medium">
          Your scores
        </p>
        {BANDS.map((band, i) => {
          const isToday = todayScore >= band.from && todayScore <= band.to;
          const count = bandCounts[i];
          return (
            <div key={band.label} className="flex items-center gap-2">
              <span className="w-10 shrink-0 text-xs text-text-muted font-sans tabular-nums text-right">
                {band.label}
              </span>
              <span className="flex-1">
                <span
                  className={`block h-4 rounded-sm text-[10px] leading-4 text-right pr-1 font-sans font-semibold tabular-nums ${
                    isToday
                      ? "bg-mustard dark:bg-mint text-bg-primary"
                      : "bg-bg-tertiary text-text-muted"
                  }`}
                  style={{ width: `${Math.max(8, (count / tallest) * 100)}%` }}
                >
                  {count}
                </span>
              </span>
            </div>
          );
        })}
      </div>

      {msLeft !== null && (
        <p className="text-center text-xs text-text-faint font-sans">
          Next daily in{" "}
          <span className="text-text-secondary tabular-nums">
            {formatCountdown(msLeft)}
          </span>
          {stats.currentStreak >= 1 && ". Come back to keep your streak going"}
          .
        </p>
      )}
    </div>
  );
}
