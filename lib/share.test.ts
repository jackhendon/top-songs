import { describe, expect, it } from "vitest";
import { buildHigherLowerShare, buildQuizShare } from "./share";

describe("buildQuizShare", () => {
  it("builds the text and a challenge link", () => {
    const share = buildQuizShare({
      artistName: "Drake",
      slug: "drake",
      guessed: [true, true, true, true, true, true, true, false, false, false],
      totalGuesses: 12,
      hintsUsed: 1,
      elapsedSeconds: 95,
    });
    expect(share.text).toBe(
      [
        "Drake top 10 on Top Songs",
        "🟩🟩🟩🟩🟩",
        "🟩🟩🟥🟥🟥",
        "7/10 in 12 guesses, 1 hint, 1:35",
        "Can you beat me?",
      ].join("\n"),
    );
    expect(share.url).toBe("https://www.topsongs.io/artist/drake?ref=share&s=7");
  });

  it("dares the reader on a low score", () => {
    const share = buildQuizShare({
      artistName: "Drake",
      slug: "drake",
      guessed: Array(10).fill(false),
      totalGuesses: 3,
      hintsUsed: 0,
      elapsedSeconds: 0,
    });
    expect(share.text).toContain("0/10 in 3 guesses\n");
    expect(share.text).toContain("Harder than it looks");
  });
});

describe("buildHigherLowerShare", () => {
  it("includes the puzzle number and day streak for the daily", () => {
    const share = buildHigherLowerShare({
      mode: "daily",
      puzzleNumber: 114,
      streak: 2,
      results: [true, true, false],
      dayStreak: 3,
    });
    expect(share.text).toBe(
      [
        "Top Songs Daily #114",
        "Streak: 2",
        "🟩🟩🟥",
        "🔥 3-day streak",
        "Same puzzle for everyone. Can you beat me?",
      ].join("\n"),
    );
    expect(share.url).toBe("https://www.topsongs.io/daily?ref=share&s=2&p=114");
  });

  it("leaves out a one-day streak", () => {
    const share = buildHigherLowerShare({
      mode: "unlimited",
      streak: 5,
      results: [true],
      dayStreak: 1,
    });
    expect(share.text).not.toContain("day streak");
    expect(share.url).toBe("https://www.topsongs.io/higher-lower?ref=share&s=5");
  });
});
