import { compareTwoStrings } from "string-similarity";

/**
 * Simplifies a song title for matching: lower case, no punctuation, no text in
 * brackets, no "feat." and similar, and no version or remaster suffix.
 */
function normalizeSongTitle(title: string): string {
  let normalized = title.toLowerCase();

  // Remove version suffixes after " - ", for example
  // "Here Comes The Sun - Remastered 2009".
  normalized = normalized.replace(
    /\s*-\s*(?:remaster(?:ed)?|live(?:\s+.+)?|acoustic|demo|instrumental|mono|stereo|radio\s+edit|single(?:\s+version)?|album\s+version|extended(?:\s+mix)?|original(?:\s+mix)?|deluxe(?:\s+edition)?|anniversary(?:\s+edition)?|platinum(?:\s+edition)?)(?:\s+\d{4})?\s*$/,
    "",
  );
  // Remove a year suffix, such as "- 2009 Remaster" or "- 2023".
  normalized = normalized.replace(/\s*-\s*\d{4}(?:\s+\w+)?\s*$/, "");

  // Remove anything in round brackets.
  normalized = normalized.replace(/\([^)]*\)/g, "");

  // Remove anything in square brackets.
  normalized = normalized.replace(/\[[^\]]*\]/g, "");

  // Remove "feat.", "ft." and similar.
  normalized = normalized.replace(/\b(feat\.?|ft\.?|featuring|with)\b.*/gi, "");

  // Treat "&" as "and".
  normalized = normalized.replace(/&/g, "and");

  // Remove punctuation.
  normalized = normalized.replace(/[^\w\s]/g, "");

  // Collapse spaces.
  normalized = normalized.replace(/\s+/g, " ").trim();

  return normalized;
}

/** True if the guess is the same as the title, or close enough. */
export function matchesSong(
  guess: string,
  songTitle: string,
  threshold: number = 0.75,
): boolean {
  const normalizedGuess = normalizeSongTitle(guess);
  const normalizedSong = normalizeSongTitle(songTitle);

  if (normalizedGuess === normalizedSong) {
    return true;
  }

  const similarity = compareTwoStrings(normalizedGuess, normalizedSong);

  return similarity >= threshold;
}

