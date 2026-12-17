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

// Every slug in the snapshot is generated at build time, including the handful
// with no stats (they render a noindexed game-only page). Both kinds read only
// data/artist-snapshot.json, so the whole catalogue builds without a single
// network request.
export function generateStaticParams() {
  return KNOWN_SLUGS.map((slug) => ({ slug }));
}

// Anything not generated above is a 404 without rendering. With this true,
// every junk slug a scanner or the legacy /:slug redirect sent here was
// rendered once and then written to the ISR cache as a permanent 404 entry,
// one function invocation and one billed write per distinct slug.
export const dynamicParams = false;

// The page is a pure function of data/artist-snapshot.json, so regenerating it
// reproduces byte-identical output. With a 24h window, crawlers walking the
// sitemap were triggering a full-catalogue regeneration every day: 74k ISR
// writes and ~59k function invocations a month, for no change in content.
// Refreshing the data means re-running the snapshot and deploying, which is
// already how it works.
export const revalidate = false;

// What the game-only page needs for an artist we hold no stats for. This used
// to be a live Spotify search at render time; the snapshot already stores the
// same search result, so the page can be prerendered with no network call.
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
      // Leads with the phrase people search ("<artist> most streamed songs")
      // rather than with "quiz", which far fewer people type. The quiz still
      // closes the title so the result says what the page is for.
      title: `${possessive(name)} Most Streamed Songs on Spotify: Top 10 Quiz`,
      // Carries a real per-artist fact so the snippet differs page to page,
      // but names no track: a title here would spoil the game in the search
      // result, before anyone even clicks through.
      description: `${possessive(name)} 10 most streamed songs on Spotify, ranked by total plays. The biggest has ${formatStreams(biggest.totalStreams)}. Guess the songs in the free quiz, or see the full list with stream counts.`,
      alternates: { canonical: `/artist/${slug}` },
      // The card is drawn on demand by ./og/route.tsx; see there for why it
      // is not an opengraph-image file.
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
    // We hold no streaming data for this artist, so there is nothing here
    // worth indexing. Serving it as a thin page is what produced the soft
    // 404s already sitting in Search Console.
    robots: { index: false, follow: true },
    openGraph: {
      title,
      images: [{ url: `/artist/${slug}/og`, ...OG_SIZE }],
    },
  };
}

export default async function ArtistPage({ params }: PageProps) {
  const { slug } = await params;

  // Unreachable with dynamicParams = false, kept as a guard in case that
  // setting is ever relaxed again.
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

  // hasStats already guarantees a non-empty topTen, which is the only case in
  // which deriveFacts returns null.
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
