import { compareTwoStrings } from "string-similarity";

/** How alike a guess and a title must be to count as a typo of it. */
const TYPO_THRESHOLD = 0.75;

/** Lower case, no accents, no punctuation. Keeps letters from any alphabet. */
function simplify(text: string): string {
  const simple = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  // Some titles are only symbols, such as "???".
  return simple || text.trim();
}

/** Removes an unbracketed "feat. X", as in "LOVE. FEAT. ZACARI." */
function dropFeature(title: string): string {
  return title.replace(/(\S)\s+(?:feat|ft|featuring)\b.*$/i, "$1");
}

/**
 * The song's name without the version or credit. Kworb puts those in brackets
 * or after " - ", as in 'All The Stars (with SZA) - From "Black Panther"'.
 */
function songName(title: string): string {
  // Brackets go first, since they can contain " - ". Kworb cuts long titles
  // short, so the last bracket may not be closed.
  const noBrackets = title.replace(/\([^)]*(?:\)|$)|\[[^\]]*(?:\]|$)/g, " ").trim();
  return simplify(dropFeature(beforeDash(noBrackets || title)));
}

function beforeDash(title: string): string {
  return title.split(/\s+[-\u2013\u2014]\s+/)[0];
}

/** Every form of a title a player might type. The first is the song's name. */
function titleForms(title: string): string[] {
  return [
    ...new Set([
      songName(title),
      // Some names include their brackets: "(I Can't Get No) Satisfaction".
      simplify(beforeDash(title)),
      // And some include the dash.
      simplify(title),
    ]),
  ];
}

/**
 * The songs a guess refers to: every version of one song, or none.
 *
 * An exact name wins over a near miss, so "Crazy Story" does not pick
 * "Crazy Story, Pt. 3". If nothing is exact, the closest title is used.
 */
export function findMatchingSongs<T extends { title: string }>(
  guess: string,
  songs: T[],
): T[] {
  if (!guess.trim()) return [];
  const guessForms = titleForms(guess);
  const typed = simplify(guess);

  const exact = songs.filter((song) => {
    const forms = titleForms(song.title);
    return forms.includes(typed) || forms[0] === guessForms[0];
  });

  let matches = exact;
  if (matches.length === 0) {
    let best = 0;
    for (const song of songs) {
      const score = Math.max(
        ...titleForms(song.title).map((form) => compareTwoStrings(typed, form)),
      );
      if (score >= TYPO_THRESHOLD && score > best) {
        best = score;
        matches = [song];
      }
    }
  }

  const names = new Set(matches.map((song) => songName(song.title)));
  return songs.filter((song) => names.has(songName(song.title)));
}
