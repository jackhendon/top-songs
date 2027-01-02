import { describe, expect, it } from "vitest";
import { parseKworbSongs } from "./kworb.mjs";

const page = (rows: string) => `<!DOCTYPE html><html><body>
<table><tbody><tr><td>Streams</td><td>9,999,999,999</td></tr></tbody></table>
<table class="addpos sortable">
<thead><tr><th>Song Title</th><th>Streams</th><th>Daily</th></tr></thead>
<tbody>${rows}</tbody></table></body></html>`;

const row = (title: string, total: string, daily: string) =>
  `<tr><td class="text"><div><a href="https://open.spotify.com/track/1">${title}</a></div></td><td>${total}</td><td>${daily}</td></tr>`;

describe("parseKworbSongs", () => {
  it("reads titles, totals and daily streams, most streamed first", () => {
    const html = page(
      row("Second", "1,500,000", "2,000") + row("First", "3,000,000", "1,000"),
    );
    expect(parseKworbSongs(html)).toEqual([
      { title: "First", totalStreams: 3000000, dailyStreams: 1000 },
      { title: "Second", totalStreams: 1500000, dailyStreams: 2000 },
    ]);
  });

  it("decodes HTML entities in titles", () => {
    const [song] = parseKworbSongs(page(row("Rock &amp; Roll", "10", "1")))!;
    expect(song.title).toBe("Rock & Roll");
  });

  it("does not read a title made of digits as a stream count", () => {
    const [song] = parseKworbSongs(page(row("742617000027", "500", "20")))!;
    expect(song).toEqual({
      title: "742617000027",
      totalStreams: 500,
      dailyStreams: 20,
    });
  });

  it("handles an empty daily column and skips rows with no streams", () => {
    const html = page(row("No daily", "500", "") + row("Nothing", "", ""));
    expect(parseKworbSongs(html)).toEqual([
      { title: "No daily", totalStreams: 500, dailyStreams: 0 },
    ]);
  });

  it("returns null when the page has no song table", () => {
    expect(parseKworbSongs("<html><body>Not here</body></html>")).toBeNull();
  });

  it("copes with very deep nesting", () => {
    const deep = "<b>".repeat(5000) + "Deep" + "</b>".repeat(5000);
    const [song] = parseKworbSongs(page(row(deep, "10", "1")))!;
    expect(song.title).toBe("Deep");
  });
});
