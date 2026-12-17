import { describe, expect, it } from "vitest";
import {
  formatFollowers,
  formatStreams,
  formatTime,
  pluralize,
  possessive,
  spotifyImage,
} from "./format";

describe("formatTime", () => {
  it("pads seconds", () => {
    expect(formatTime(65)).toBe("1:05");
    expect(formatTime(0)).toBe("0:00");
  });
});

describe("pluralize", () => {
  it("uses the singular for one", () => {
    expect(pluralize(1, "guess", "guesses")).toBe("guess");
    expect(pluralize(2, "guess", "guesses")).toBe("guesses");
    expect(pluralize(3, "hint")).toBe("hints");
  });
});

describe("possessive", () => {
  it("adds 's, or only ' after an s", () => {
    expect(possessive("Drake")).toBe("Drake's");
    expect(possessive("The Beatles")).toBe("The Beatles'");
  });
});

describe("spotifyImage", () => {
  const url640 = "https://i.scdn.co/image/ab6761610000e5eb4293385d324db8558179afd9";

  it("swaps the size prefix", () => {
    expect(spotifyImage(url640)).toBe(
      "https://i.scdn.co/image/ab6761610000f1784293385d324db8558179afd9",
    );
    expect(spotifyImage(url640, 320)).toBe(
      "https://i.scdn.co/image/ab676161000051744293385d324db8558179afd9",
    );
  });

  it("leaves other URLs alone", () => {
    expect(spotifyImage(undefined)).toBeUndefined();
    expect(spotifyImage("https://example.com/image/abc")).toBe("https://example.com/image/abc");
  });
});

describe("formatStreams", () => {
  it("uses billions and millions", () => {
    expect(formatStreams(4_523_000_000)).toBe("4.52 billion");
    expect(formatStreams(12_340_000_000)).toBe("12.3 billion");
    expect(formatStreams(830_400_000)).toBe("830 million");
  });

  it("does not show 1000 million", () => {
    expect(formatStreams(999_700_000)).toBe("1.00 billion");
  });
});

describe("formatFollowers", () => {
  it("abbreviates", () => {
    expect(formatFollowers(12_340_000)).toBe("12.3M");
    expect(formatFollowers(2_000_000)).toBe("2M");
    expect(formatFollowers(450_400)).toBe("450K");
    expect(formatFollowers(999_600)).toBe("1M");
  });
});
