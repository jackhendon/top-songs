import { toJsonLd } from "@/lib/jsonLd";
import { possessive } from "@/lib/artistCopy";

interface ArtistSchemaProps {
  artistName: string;
  artistSlug: string;
  artistImage?: string | null;
  genres?: string[];
}

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://www.topsongs.io";


// No FAQPage markup. Google has shown FAQ rich results only for well-known
// government and health sites since 2023, so it earned nothing here, while
// costing ~3 KB per artist page (once in the HTML, once in the flight data).
// The FAQ itself stays on the page as visible text, which is what Bing and AI
// crawlers read.
export default function ArtistSchema({
  artistName,
  artistSlug,
  artistImage,
  genres,
}: ArtistSchemaProps) {
  const pageUrl = `${baseUrl}/artist/${artistSlug}`;

  const musicGroupSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "MusicGroup",
    name: artistName,
    url: pageUrl,
  };
  if (artistImage) musicGroupSchema.image = artistImage;
  if (genres?.length) musicGroupSchema.genre = genres;

  const gameSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Game",
    name: `${artistName} Top Songs Quiz`,
    url: pageUrl,
    genre: "Music trivia",
    gamePlatform: "Web browser",
    numberOfPlayers: { "@type": "QuantitativeValue", value: 1 },
    description: `Guess ${possessive(artistName)} ten most-streamed songs on Spotify, ranked by estimated total streams.`,
    isAccessibleForFree: true,
  };
  if (artistImage) gameSchema.image = artistImage;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(musicGroupSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(gameSchema) }}
      />
    </>
  );
}
