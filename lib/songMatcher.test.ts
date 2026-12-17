import { describe, expect, it } from "vitest";
import { matchesSong } from "./songMatcher";

describe("matchesSong", () => {
  it("ignores case and punctuation", () => {
    expect(matchesSong("gods plan", "God's Plan")).toBe(true);
  });

  it("ignores remaster suffixes", () => {
    expect(matchesSong("here comes the sun", "Here Comes The Sun - Remastered 2009")).toBe(true);
  });

  it("ignores featured artists in brackets", () => {
    expect(matchesSong("one dance", "One Dance (feat. Wizkid & Kyla)")).toBe(true);
  });

  it("treats & and 'and' as the same", () => {
    expect(matchesSong("rock and roll", "Rock & Roll")).toBe(true);
  });

  it("forgives a small typo", () => {
    expect(matchesSong("bohemian rapsody", "Bohemian Rhapsody")).toBe(true);
  });

  it("rejects a different song", () => {
    expect(matchesSong("hotline bling", "God's Plan")).toBe(false);
  });
});
