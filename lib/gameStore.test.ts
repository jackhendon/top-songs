import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./analytics", () => ({
  trackGameStart: vi.fn(),
  trackGuess: vi.fn(),
  trackGameWon: vi.fn(),
  trackGameAbandoned: vi.fn(),
  trackHintReveal: vi.fn(),
  trackQuizLoaded: vi.fn(),
}));

import { useGameStore } from "./gameStore";

const titles = [
  "Despacito", "Despacito - Remix", "Three", "Four", "Five",
  "Six", "Seven", "Eight", "Nine", "Ten", "Eleven",
];
const songs = titles.map((title, i) => ({
  rank: i + 1, title, totalStreams: 100 - i, dailyStreams: 0,
}));

describe("makeGuess", () => {
  beforeEach(() => {
    useGameStore.getState().startGame("A", "id", undefined, songs, songs.slice(0, 10));
  });

  it("fills every slot that holds a version of the song", () => {
    const { makeGuess } = useGameStore.getState();
    expect(makeGuess("despacito")).toEqual({ result: "correct-top10", rank: 1 });
    expect([...useGameStore.getState().guessedIndices]).toEqual([0, 1]);
    expect(makeGuess("despacito remix").result).toBe("duplicate");
  });

  it("wins when the last guess fills the last two slots", () => {
    const { makeGuess } = useGameStore.getState();
    for (const title of titles.slice(2, 10)) makeGuess(title);
    expect(useGameStore.getState().isGameWon).toBe(false);
    makeGuess("despacito");
    expect(useGameStore.getState().isGameWon).toBe(true);
  });

  it("puts a song outside the top 10 in the overflow list", () => {
    expect(useGameStore.getState().makeGuess("eleven").result).toBe("correct-overflow");
  });
});
