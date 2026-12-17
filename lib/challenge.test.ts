import { afterEach, describe, expect, it, vi } from "vitest";
import { compareToChallenge, readChallenge } from "./challenge";

function visit(search: string) {
  vi.stubGlobal("window", { location: { search } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("readChallenge", () => {
  it("reads the score from a shared link", () => {
    visit("?ref=share&s=7");
    expect(readChallenge({ max: 10 })).toEqual({ score: 7 });
  });

  it("ignores links that were not shared", () => {
    visit("?s=7");
    expect(readChallenge({ max: 10 })).toBeNull();
  });

  it("ignores scores out of range or malformed", () => {
    visit("?ref=share&s=11");
    expect(readChallenge({ max: 10 })).toBeNull();
    visit("?ref=share&s=abc");
    expect(readChallenge({ max: 10 })).toBeNull();
  });

  it("only counts a daily link on the same puzzle", () => {
    visit("?ref=share&s=4&p=12");
    expect(readChallenge({ max: 15, puzzleNumber: 12 })).toEqual({ score: 4 });
    expect(readChallenge({ max: 15, puzzleNumber: 13 })).toBeNull();
  });

  it("returns null on the server", () => {
    expect(readChallenge({ max: 10 })).toBeNull();
  });
});

describe("compareToChallenge", () => {
  it("compares scores", () => {
    expect(compareToChallenge(8, { score: 7 })).toBe("beat");
    expect(compareToChallenge(7, { score: 7 })).toBe("tied");
    expect(compareToChallenge(6, { score: 7 })).toBe("lost");
  });
});
