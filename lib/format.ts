/**
 * Formatting helpers. No data imports here: client components use this file,
 * and importing the artist list would add 130 KB to the browser bundle.
 */

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function pluralize(
  count: number,
  singular: string,
  plural?: string,
): string {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}

/** "4.52 billion", "830 million". Used in page copy and the higher/lower cards. */
export function formatStreams(streams: number): string {
  if (streams >= 1_000_000_000) {
    const bn = streams / 1_000_000_000;
    return `${bn >= 10 ? bn.toFixed(1) : bn.toFixed(2)} billion`;
  }
  if (streams >= 999_500_000) {
    // Would otherwise round to "1000 million" rather than "1.00 billion".
    return "1.00 billion";
  }
  if (streams >= 1_000_000) {
    return `${Math.round(streams / 1_000_000)} million`;
  }
  return streams.toLocaleString("en-GB");
}

/** "Drake's", but "The Beatles'". About one artist name in eight ends in s. */
export function possessive(name: string): string {
  return /s$/i.test(name) ? `${name}'` : `${name}'s`;
}
