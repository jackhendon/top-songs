import { notFound } from "next/navigation";
import { Metadata } from "next";
import Link from "next/link";
import {
  KNOWN_SLUGS,
  getArtistSnapshot,
  hasStats,
  isKnownArtistSlug,
} from "@/lib/artistSnapshot";
import { getRelatedArtists } from "@/lib/relatedArtists";
import { genreLinksForTags } from "@/lib/genres";
import {
  aboutParagraph,
  buildFaq,
  deriveFacts,
  statsParagraph,
} from "@/lib/artistCopy";
import { formatStreams, possessive } from "@/lib/format";
import ArtistGame from "@/components/ArtistGame";
import { OG_SIZE } from "@/lib/ogSize";
import ArtistSchema from "@/components/ArtistSchema";
import ArtistNotes from "@/components/ArtistNotes";

interface PageProps {
  params: Promise<{ slug: string }>;
}

// Every slug in the snapshot is built at build time, including the few with no
// stats, which get a game-only page that is not indexed. All of them read only
// data/artist-snapshot.json, so the build makes no network requests.
export function generateStaticParams() {
  return KNOWN_SLUGS.map((slug) => ({ slug }));
}

// Any other slug is a 404 without rendering. Otherwise each junk slug from a
// scanner would be rendered once and cached, which Vercel bills for.
export const dynamicParams = false;

// The page only depends on data/artist-snapshot.json, so it never needs to
// regenerate between deploys. A 24-hour window had crawlers regenerating every
// page daily, about 74,000 cache writes a month for no change. New data comes
// with the weekly snapshot deploy.
export const revalidate = false;

// What the game-only page needs for an artist with no stats. It comes from the
// snapshot, so the page needs no network call.
function snapshotMetadata(record: ReturnType<typeof getArtistSnapshot>) {
  if (!record?.spotifyId) return null;
  return {
    artistName: record.spotifyName || record.name,
    artistId: record.spotifyId,
    imageUrl: record.imageUrl ?? undefined,
  };
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  if (!isKnownArtistSlug(slug)) return { title: "Artist Not Found" };

  const record = getArtistSnapshot(slug);

  if (hasStats(record)) {
    const name = record.spotifyName || record.name;
    const biggest = record.topTen[0];

    return {
      // Starts with what people search for ("<artist> most streamed songs").
      // Far fewer people search for "quiz", so that comes last.
      title: `${possessive(name)} Most Streamed Songs on Spotify: Top 10 Quiz`,
      // Uses a fact about the artist so each page's snippet is different, but
      // names no track, which would give away an answer in search results.
      description: `${possessive(name)} 10 most streamed songs on Spotify, ranked by total plays. The biggest has ${formatStreams(biggest.totalStreams)}. Guess the songs in the free quiz, or see the full list with stream counts.`,
      alternates: { canonical: `/artist/${slug}` },
      // The image comes from ./og/route.tsx. That file says why it is not an
      // opengraph-image file.
      openGraph: {
        title: `${name} Top Songs Quiz`,
        description: `Can you name ${possessive(name)} 10 most-streamed songs on Spotify?`,
        url: `/artist/${slug}`,
        siteName: "Top Songs",
        images: [{ url: `/artist/${slug}/og`, ...OG_SIZE, alt: `${name} top 10 songs quiz` }],
      },
      twitter: {
        card: "summary_large_image",
        title: `${name} Top Songs Quiz`,
        description: `Can you name ${possessive(name)} 10 most-streamed songs on Spotify?`,
        images: [`/artist/${slug}/og`],
      },
    };
  }

  const metadata = snapshotMetadata(record);
  if (!metadata) return { title: "Artist Not Found" };

  const title = `${metadata.artistName} Top Songs Quiz: Guess the 10 Most Streamed Hits`;
  return {
    title,
    description: `Play the ${metadata.artistName} trivia game. Guess their top 10 Spotify songs at topsongs.io.`,
    alternates: { canonical: `/artist/${slug}` },
    // No streaming data for this artist, so keep the page out of search
    // results. Google treats near-empty pages as soft 404s.
    robots: { index: false, follow: true },
    openGraph: {
      title,
      images: [{ url: `/artist/${slug}/og`, ...OG_SIZE }],
    },
  };
}

export default async function ArtistPage({ params }: PageProps) {
  const { slug } = await params;

  // Cannot happen while dynamicParams is false. Kept in case that changes.
  if (!isKnownArtistSlug(slug)) notFound();

  const record = getArtistSnapshot(slug);

  // --- artists we have no streaming data for: game only, noindexed above ---
  if (!hasStats(record)) {
    const metadata = snapshotMetadata(record);
    if (!metadata) notFound();

    return (
      <ArtistGame
        artistName={metadata.artistName}
        artistId={metadata.artistId}
        artistImage={metadata.imageUrl}
        slug={slug}
      >
        <section className="max-w-2xl mx-auto px-4 pb-10 space-y-4">
          <h1 className="text-xl font-display font-extrabold text-text-primary tracking-[-0.02em]">
            {metadata.artistName} Top Songs Quiz
          </h1>
          <p className="text-sm text-text-secondary leading-relaxed">
            Guess {possessive(metadata.artistName)} ten most-streamed songs on
            Spotify. Streaming figures for this artist are still being compiled,
            so the notes and stats shown on other artist pages are not available
            here yet.
          </p>
          <Link prefetch={false}
            href="/directory"
            className="text-sm text-mustard dark:text-mint underline underline-offset-2"
          >
            Browse all artists
          </Link>
        </section>
      </ArtistGame>
    );
  }

  // hasStats means topTen is not empty, so deriveFacts cannot return null.
  const facts = deriveFacts(record)!;

  const name = facts.name;
  const about = aboutParagraph(facts);
  const stats = statsParagraph(facts);
  const faq = buildFaq(facts);
  const related = getRelatedArtists(slug);
  const genreLinks = genreLinksForTags(facts.genres).slice(0, 3);

  return (
    <>
      <ArtistSchema
        artistName={name}
        artistSlug={slug}
        artistImage={record.imageUrl ?? undefined}
        genres={facts.genres}
      />
      <ArtistGame
        artistName={name}
        artistId={record.spotifyId ?? ""}
        artistImage={record.imageUrl ?? undefined}
        slug={slug}
        relatedArtists={related}
      >
        <ArtistNotes
          name={name}
          about={about}
          stats={stats}
          faq={faq}
          topTen={facts.topTen.map((t) => ({
            rank: t.rank,
            title: t.title,
            totalStreams: t.totalStreams,
          }))}
          related={related}
          genres={genreLinks}
        />
      </ArtistGame>
    </>
  );
}
