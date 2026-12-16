import { ALL_GENRES } from "@/lib/genres";
import { INDEXABLE_SLUGS, getArtistSnapshot } from "@/lib/artistSnapshot";

/**
 * /llms.txt, the plain-text site summary that AI answer engines look for
 * (https://llmstxt.org). It tells them what the site is, where the figures
 * come from, and which pages hold which data, so a question like "what are
 * the most streamed corridos tumbados artists" can be answered from, and cited
 * to, the right genre page.
 *
 * Built at deploy from the same snapshot as the pages, so it never drifts.
 * Names no track titles, for the same reason the pages hide them on load.
 */

export const dynamic = "force-static";
export const revalidate = false;

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://www.topsongs.io";

export function GET() {
  const topArtists = INDEXABLE_SLUGS.map((slug) => getArtistSnapshot(slug)!)
    .sort((a, b) => (b.totalStreamsTopTen ?? 0) - (a.totalStreamsTopTen ?? 0))
    .slice(0, 50);

  const lines = [
    "# Top Songs",
    "",
    `> Free browser music games built on Spotify streaming data. Guess any of ${INDEXABLE_SLUGS.length.toLocaleString("en-GB")} artists' ten most-streamed songs, play higher or lower on stream counts, or take the daily challenge.`,
    "",
    "Stream figures are estimated all-time Spotify play counts from Kworb.net, refreshed weekly. Genres are Spotify's own artist tags. Each artist page has the artist's ten most-streamed songs with play counts, collapsed by default so the quiz is not spoiled.",
    "",
    "## Games",
    "",
    `- [Guess the top 10](${baseUrl}/): pick an artist and name their ten most-streamed songs`,
    `- [Higher or Lower](${baseUrl}/higher-lower): which of two songs has more Spotify streams`,
    `- [Daily Challenge](${baseUrl}/daily): one chain of fifteen songs a day, the same for everyone`,
    "",
    "## Genres",
    "",
    `Each genre page ranks its artists by the combined streams of their ten biggest songs. Index: ${baseUrl}/genre`,
    "",
    ...ALL_GENRES.map(
      (g) =>
        `- [Most streamed ${g.label} artists](${baseUrl}/genre/${g.slug}): ${g.artists.length} artists, led by ${g.artists[0].name}`,
    ),
    "",
    "## Most streamed artists",
    "",
    ...topArtists.map(
      (r) =>
        `- [${r.spotifyName || r.name} top songs](${baseUrl}/artist/${r.slug})`,
    ),
    "",
    "## More",
    "",
    `- [Artist directory](${baseUrl}/directory): every artist, alphabetical`,
    `- [FAQ](${baseUrl}/faq): how the games work and where the data comes from`,
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
