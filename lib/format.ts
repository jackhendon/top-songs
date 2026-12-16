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

/** "12.3M", "450K". */
export function formatFollowers(count: number): string {
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (count >= 999_500) {
    return "1M";
  }
  if (count >= 1_000) {
    return `${Math.round(count / 1_000)}K`;
  }
  return count.toLocaleString("en-GB");
}

/** "Drake's", but "The Beatles'". About one artist name in eight ends in s. */
export function possessive(name: string): string {
  return /s$/i.test(name) ? `${name}'` : `${name}'s`;
}

/**
 * The first 16 characters of a Spotify image ID set its size. The API returns
 * the 640px image (about 62 KB), but most photos show at 40px, so swap in the
 * 160px one (about 7 KB).
 *
 * Any URL that does not look like a Spotify image is returned unchanged.
 */
const SPOTIFY_IMAGE_SIZES = {
  160: "ab6761610000f178",
  320: "ab67616100005174",
  640: "ab6761610000e5eb",
} as const;

export function spotifyImage(
  url: string | undefined,
  size: keyof typeof SPOTIFY_IMAGE_SIZES = 160,
): string | undefined {
  if (!url) return url;

  const [base, id] = url.split("/image/");
  if (!id || id.length <= 16 || !/^https:\/\/i\.scdn\.co$/.test(base)) {
    return url;
  }

  return `${base}/image/${SPOTIFY_IMAGE_SIZES[size]}${id.slice(16)}`;
}
