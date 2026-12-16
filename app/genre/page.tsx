import { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { ALL_GENRES } from "@/lib/genres";

export const revalidate = false;

export const metadata: Metadata = {
  title: `Music Genres: ${ALL_GENRES.length} Genres Ranked by Spotify Streams | Top Songs`,
  description:
    "Browse the most streamed artists in every genre on Spotify, from pop and hip hop to reggaeton, k-pop, corridos and Bollywood. Then guess each artist's top 10 songs.",
  alternates: { canonical: "/genre" },
};

export default function GenreIndexPage() {
  return (
    <div className="min-h-screen flex flex-col bg-bg-primary">
      <Header logoHref="/" asHeading={false} />

      <main className="flex-1 container mx-auto px-4 py-8 max-w-4xl space-y-6">
        <div className="space-y-3">
          <h1 className="font-display text-2xl font-extrabold text-text-primary tracking-[-0.02em]">
            Browse Artists by Genre
          </h1>
          <p className="text-sm text-text-secondary leading-relaxed max-w-2xl">
            Every genre below ranks its artists by the Spotify streams of their
            ten biggest songs. Pick a scene you know, see who leads it, then
            test yourself on any artist&apos;s top 10. Genres are Spotify&apos;s
            own tags, so an artist can appear in several.
          </p>
        </div>

        {/* Plain links with one class on the list: 200-odd styled cards
            made this page heavier than an artist page. */}
        <ul className="columns-2 sm:columns-3 md:columns-4 gap-6 text-sm font-sans [&_li]:py-1 [&_a]:text-text-secondary [&_a]:underline [&_a]:underline-offset-2 [&_a:hover]:text-text-primary">
          {ALL_GENRES.map((genre) => (
            <li key={genre.slug}>
              <Link prefetch={false} href={`/genre/${genre.slug}`}>
                {`${genre.label} (${genre.artists.length})`}
              </Link>
            </li>
          ))}
        </ul>
      </main>

      <Footer />
    </div>
  );
}
