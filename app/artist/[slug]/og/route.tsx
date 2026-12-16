import { getArtistSnapshot, hasStats, isKnownArtistSlug } from "@/lib/artistSnapshot";
import { formatStreams, possessive } from "@/lib/artistCopy";
import { spotifyImage } from "@/lib/format";
import { QuizSlots, renderOgCard } from "@/lib/ogCard";

/**
 * Link preview card for an artist quiz, at /artist/<slug>/og.
 *
 * A route handler rather than an opengraph-image file on purpose. The file
 * convention would prerender nearly 3,000 PNGs at build and store each one as
 * a prerender, which crawlers would then read back like the pages themselves.
 * Here a card is drawn only when a link is actually shared, and the CDN keeps
 * it for a week, so each artist costs at most one render a week.
 *
 * Only known artists get a card, so the route cannot be used to render
 * arbitrary text. It names no track: a title here would spoil the game in a
 * group chat before anyone clicks.
 */

const LATIN = /^[\u0000-\u024F\u2010-\u2019]*$/;

const CACHE = "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400";

/** The artist photo as a data URL, or undefined if Spotify's CDN fails. */
async function loadImage(url?: string | null): Promise<string | undefined> {
  if (!url) return undefined;
  try {
    const res = await fetch(spotifyImage(url, 320) ?? url, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return undefined;
    const type = res.headers.get("content-type") ?? "image/jpeg";
    const bytes = Buffer.from(await res.arrayBuffer());
    return `data:${type};base64,${bytes.toString("base64")}`;
  } catch {
    // A card without the photo beats no card.
    return undefined;
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  if (!isKnownArtistSlug(slug)) {
    return new Response("Not found", { status: 404 });
  }

  const record = getArtistSnapshot(slug);
  // The bundled font is Latin only. A name in another script (one artist
  // today, ヨルシカ) falls back to its romanised catalogue name rather than
  // rendering as empty boxes.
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
    imageUrl: await loadImage(record?.imageUrl),
    visual: <QuizSlots />,
  });

  image.headers.set("Cache-Control", CACHE);
  return image;
}
