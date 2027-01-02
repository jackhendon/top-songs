/** One or two characters to stand for an artist: "TS", "B" for The Beatles. */
export function artistInitials(name: string): string {
  const words = name
    .normalize("NFC")
    .replace(/^the\s+/i, "")
    .split(/[\s/&+.-]+/)
    .map((word) => word.replace(/[^\p{L}\p{N}$]/gu, ""))
    .filter(Boolean);
  const first = words.slice(0, 2).map((word) => [...word][0]);
  return (first.join("") || [...name.trim()][0] || "?").toUpperCase();
}

/** A number below `count`, always the same for the same name. */
export function badgeTone(name: string, count: number): number {
  let h = 0;
  for (const char of name) h = (h * 31 + char.codePointAt(0)!) >>> 0;
  return h % count;
}
