import { describe, expect, it } from "vitest";
import { buildChain } from "./higherLower";
import { puzzleNumber, todayKey } from "./dailyStats";

describe("buildChain", () => {
  it("gives the same chain for the same seed", () => {
    expect(buildChain("2026-12-16", 15)).toEqual(buildChain("2026-12-16", 15));
  });

  it("gives a different chain for a different seed", () => {
    expect(buildChain("2026-12-16", 15)).not.toEqual(buildChain("2026-12-17", 15));
  });

  it("returns length + 1 tracks with no repeats or back-to-back artists", () => {
    const chain = buildChain("test-seed", 15);
    expect(chain).toHaveLength(16);
    const keys = chain.map((t) => `${t.artistSlug}::${t.title}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (let i = 1; i < chain.length; i++) {
      expect(chain[i].artistSlug).not.toBe(chain[i - 1].artistSlug);
    }
  });

  it("falls back to the default scene for an unknown one", () => {
    expect(buildChain("seed", 10, "not-a-scene")).toEqual(buildChain("seed", 10));
  });
});

describe("daily dates", () => {
  it("uses the UTC date", () => {
    expect(todayKey(new Date(Date.UTC(2026, 11, 16, 23, 59)))).toBe("2026-12-16");
  });

  it("numbers puzzles from launch day", () => {
    expect(puzzleNumber("2026-08-25")).toBe(1);
    expect(puzzleNumber("2026-08-26")).toBe(2);
  });
});
