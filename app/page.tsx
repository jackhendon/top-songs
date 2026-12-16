import Header from "@/components/Header";
import ArtistSelector from "@/components/ArtistSelector";
import Footer from "@/components/Footer";
import ModePicker from "@/components/ModePicker";
import { getDailyArtistSlug, ARTIST_BIOS } from "@/lib/artistBios";
import { getArtistMetadata } from "@/lib/getArtistMetadata";
import { slugToArtistName } from "@/lib/slugs";
import { toJsonLd } from "@/lib/jsonLd";

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://www.topsongs.io";

// Names the site as an entity, so search engines and answer engines connect
// "Top Songs" and "topsongs.io" to this domain. A brand search currently
// returns unrelated apps and libraries with the same name.
const SITE_SCHEMA = [
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Top Songs",
    alternateName: ["TopSongs.io", "topsongs.io"],
    url: `${baseUrl}/`,
    description:
      "Free browser music games built on Spotify streaming data: guess an artist's top 10, higher or lower on stream counts, and a daily challenge.",
  },
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Top Songs",
    url: `${baseUrl}/`,
  },
];

export default async function HomePage() {
  const dailySlug = getDailyArtistSlug();
  const dailyName = slugToArtistName(dailySlug);
  const meta = await getArtistMetadata(dailyName);
  const dailyArtist = {
    slug: dailySlug,
    name: dailyName,
    imageUrl: meta?.imageUrl,
    bio: ARTIST_BIOS[dailySlug],
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg-primary">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(SITE_SCHEMA) }}
      />
      <Header logoHref="/" />

      <main className="flex-1 container mx-auto px-4 py-8 max-w-4xl">
        <ArtistSelector dailyArtist={dailyArtist} />
        <ModePicker />
        <section className="mt-8 px-2">
          <h2 className="font-display text-base font-bold text-text-secondary mb-2 tracking-[-0.02em]">
            Why Play Top Songs?
          </h2>
          <p className="text-sm text-text-muted font-sans leading-relaxed">
            TopSongs.io is a set of free browser games built on Spotify
            streaming data rather than opinion. Guess any artist&apos;s ten
            most-streamed songs across nearly 3,000 artists, play higher or
            lower on stream counts, or take the daily challenge, where everyone
            gets the same chain and a single attempt. The figures come from
            Kworb.net and are refreshed every week.
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}
