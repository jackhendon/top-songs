import { getArtistSnapshot, hasStats, isKnownArtistSlug } from "@/lib/artistSnapshot";
import { formatStreams, possessive } from "@/lib/format";
import { artistInitials } from "@/lib/artistBadge";
import { QuizSlots, renderOgCard } from "@/lib/ogCard";

/**
 * The link preview image for an artist quiz, at /artist/<slug>/og.
 *
 * This is a route rather than an opengraph-image file. The file version would
 * build nearly 3,000 images at deploy time. Here an image is only drawn when a
 * link is shared, and the CDN keeps it for a week.
 *
 * Only known artists get an image, so the route cannot render any text it is
 * given. It names no track, which would give away an answer.
 */

const LATIN = /^[\u0000-\u024F\u2010-\u2019]*$/;

const CACHE = "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  if (!isKnownArtistSlug(slug)) {
    return new Response("Not found", { status: 404 });
  }

  const record = getArtistSnapshot(slug);
  // The font only covers Latin script. A name in another script, such as
  // ヨルシカ, uses the catalogue's romanised name instead of empty boxes.
  const spotifyName = record?.spotifyName;
  const name =
    spotifyName && LATIN.test(spotifyName) ? spotifyName : record?.name || slug;
  const subtitle = hasStats(record)
    ? `The biggest has ${formatStreams(record.topTen[0].totalStreams)} Spotify streams. How many of the ten can you get?`
    : "Guess their ten most-streamed songs on Spotify.";

  const image = await renderOgCard({
    eyebrow: "Top 10 quiz",
    title: `Can you name ${possessive(name)} top 10 songs?`,
    subtitle,
    initials: artistInitials(name),
    visual: <QuizSlots />,
  });

  image.headers.set("Cache-Control", CACHE);
  return image;
}
