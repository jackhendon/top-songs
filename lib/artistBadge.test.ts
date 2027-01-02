import { describe, expect, it } from "vitest";
import { artistInitials, badgeTone } from "./artistBadge";

describe("artistInitials", () => {
  it.each([
    ["Taylor Swift", "TS"],
    ["Drake", "D"],
    ["The Beatles", "B"],
    ["The The", "T"],
    ["Tyler, The Creator", "TT"],
    ["AC/DC", "AD"],
    ["A$AP Rocky", "AR"],
    ["21 Savage", "2S"],
    ["Beyoncé", "B"],
    ["\u30e8\u30eb\u30b7\u30ab", "\u30e8"],
    ["???", "?"],
    ["$uicideboy$", "$"],
  ])("%s", (name, initials) => {
    expect(artistInitials(name)).toBe(initials);
  });
});

describe("badgeTone", () => {
  it("is stable and in range", () => {
    expect(badgeTone("Drake", 4)).toBe(badgeTone("Drake", 4));
    for (const name of ["Drake", "V", "\u30e8\u30eb\u30b7\u30ab"]) {
      expect(badgeTone(name, 4)).toBeGreaterThanOrEqual(0);
      expect(badgeTone(name, 4)).toBeLessThan(4);
    }
  });
});
