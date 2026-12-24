import { describe, expect, it } from "vitest";
import { findMatchingSongs } from "./songMatcher";

const matchesSong = (guess: string, title: string) =>
  findMatchingSongs(guess, [{ title }]).length > 0;

const find = (guess: string, titles: string[]) =>
  findMatchingSongs(guess, titles.map((title) => ({ title }))).map((s) => s.title);

describe("findMatchingSongs", () => {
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

  it.each([
    ["all the stars", 'All The Stars (with SZA) - From "Black Panther: The Album"'],
    ["sunflower", "Sunflower - Spider-Man: Into the Spider-Verse"],
    ["te bote", "Te Bot\u00e9 - Remix"],
    ["save your tears", "Save Your Tears (Remix) (with Ariana Grande) - Bonus Track"],
    ["love", "LOVE. FEAT. ZACARI."],
    ["i can't get no satisfaction", "(I Can't Get No) Satisfaction - Mono"],
    ["humraah", 'Humraah (From "Malang - Unleash The Madness")'],
    ["ella y yo", "Ella Y Yo (feat. Farruko, Ozuna, Arcangel"],
    ["satisfaction", "(I Can't Get No) Satisfaction - Mono"],
  ])("accepts %s for %s", (guess, title) => {
    expect(matchesSong(guess, title)).toBe(true);
  });

  it("keeps the word 'with' in a title", () => {
    expect(matchesSong("die", "Die With A Smile")).toBe(false);
    expect(matchesSong("die with a smile", "Die With A Smile")).toBe(true);
  });

  it("compares titles in other alphabets", () => {
    expect(matchesSong("\ubd04\ub0a0", "\ubd04\ub0a0")).toBe(true);
    expect(matchesSong("\uc548\ub155", "\ubd04\ub0a0")).toBe(false);
  });

  it("matches nothing for an empty guess", () => {
    expect(matchesSong(" ", "???")).toBe(false);
  });

  it("prefers the exact name over a near miss", () => {
    const titles = ["Crazy Story, Pt. 3", "Crazy Story", "Crazy Story (feat. Lil Durk) - Remix"];
    expect(find("crazy story", titles)).toEqual(titles.slice(1));
    expect(find("crazy story pt 3", titles)).toEqual(titles.slice(0, 1));
  });
});
