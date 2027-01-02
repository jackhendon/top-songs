import { describe, expect, it } from "vitest";
import {
  formatStreams,
  formatTime,
  pluralize,
  possessive,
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
