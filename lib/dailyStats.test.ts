import { describe, expect, it } from "vitest";
import { computeDailyStats, formatCountdown, msUntilNextDaily } from "./dailyStats";

const results = (entries: [string, number][]) => new Map(entries);

describe("computeDailyStats", () => {
  it("is empty with no results", () => {
    const stats = computeDailyStats(new Map(), "2026-12-16");
    expect(stats).toMatchObject({ played: 0, currentStreak: 0, bestStreak: 0, playedToday: false });
  });

  it("counts a streak that ends today", () => {
    const stats = computeDailyStats(
      results([
        ["2026-12-14", 3],
        ["2026-12-15", 5],
        ["2026-12-16", 7],
      ]),
      "2026-12-16",
    );
    expect(stats.currentStreak).toBe(3);
    expect(stats.playedToday).toBe(true);
    expect(stats.averageScore).toBe(5);
  });

  it("keeps the streak alive until today is over", () => {
    const stats = computeDailyStats(
      results([
        ["2026-12-14", 1],
        ["2026-12-15", 1],
      ]),
      "2026-12-16",
    );
    expect(stats.currentStreak).toBe(2);
    expect(stats.playedToday).toBe(false);
  });

  it("breaks the streak after a missed day but remembers the best", () => {
    const stats = computeDailyStats(
      results([
        ["2026-12-01", 2],
        ["2026-12-02", 2],
        ["2026-12-03", 2],
        ["2026-12-16", 4],
      ]),
      "2026-12-16",
    );
    expect(stats.currentStreak).toBe(1);
    expect(stats.bestStreak).toBe(3);
  });

  it("buckets scores and clamps out-of-range ones", () => {
    const stats = computeDailyStats(
      results([
        ["2026-12-15", 20],
        ["2026-12-16", 2],
      ]),
      "2026-12-16",
      15,
    );
    expect(stats.scoreCounts).toHaveLength(16);
    expect(stats.scoreCounts[15]).toBe(1);
    expect(stats.scoreCounts[2]).toBe(1);
  });
});

describe("msUntilNextDaily", () => {
  it("counts down to midnight UTC", () => {
    expect(msUntilNextDaily(Date.UTC(2026, 11, 16, 23, 0))).toBe(60 * 60_000);
  });
});

describe("formatCountdown", () => {
  it("shows hours and minutes, rounding up", () => {
    expect(formatCountdown(90 * 60_000)).toBe("1h 30m");
    expect(formatCountdown(30_000)).toBe("1m");
    expect(formatCountdown(-5)).toBe("0m");
  });
});
