import { toJsonLd } from "@/lib/jsonLd";
import { possessive } from "@/lib/format";

interface ArtistSchemaProps {
  artistName: string;
  artistSlug: string;
  artistImage?: string | null;
  genres?: string[];
}

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://www.topsongs.io";


// No FAQPage markup. Since 2023 Google only shows FAQ results for government
// and health sites, and it added about 3 KB to each artist page. The FAQ is
// still on the page as text.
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
