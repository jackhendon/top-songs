import { notFound } from "next/navigation";
import { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { ALL_GENRES, getGenre, relatedGenres } from "@/lib/genres";
import { formatFollowers, formatStreams } from "@/lib/artistCopy";
import { toJsonLd } from "@/lib/jsonLd";

interface PageProps {
  params: Promise<{ slug: string }>;
}

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://www.topsongs.io";

export function generateStaticParams() {
  return ALL_GENRES.map((genre) => ({ slug: genre.slug }));
}

// The set of genres is fixed by the snapshot, so anything else is a 404 rather
// than a function invocation, and nothing here changes between deploys.
export const dynamicParams = false;
export const revalidate = false;

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const genre = getGenre(slug);
  if (!genre) return { title: "Genre Not Found" };

  const top = genre.artists.slice(0, 3).map((a) => a.name);
  const title = `Most Streamed ${genre.label} Artists on Spotify, Ranked`;
  const description = `The ${genre.artists.length} biggest ${genre.label} artists ranked by Spotify streams: ${top.join(", ")} and more. See the numbers, then guess each artist's top 10 songs in a free quiz.`;

  return {
    title: `${title} | Top Songs`,
    description,
    alternates: { canonical: `/genre/${slug}` },
    openGraph: { title, description },
  };
}

export default async function GenrePage({ params }: PageProps) {
  const { slug } = await params;
  const genre = getGenre(slug);
  if (!genre) notFound();

  const { label, artists } = genre;
  const [first, second, third] = artists;
  const related = relatedGenres(genre);
  const pageUrl = `${baseUrl}/genre/${slug}`;

  // Only names and stream totals, never a track title: this page is indexed
  // and readable on load, and a song name here would give away a quiz answer.
  const intro =
    `We track ${artists.length} ${label} artists on Spotify, with a combined ` +
    `${formatStreams(genre.totalStreams)} streams across their ten biggest songs. ` +
    `${first.name} leads with ${formatStreams(first.totalTopTen)} top-10 streams` +
    (second
      ? `, ahead of ${second.name} (${formatStreams(second.totalTopTen)})` +
        (third ? ` and ${third.name} (${formatStreams(third.totalTopTen)})` : "")
      : "") +
    `. Every artist below has a quiz: try to name their ten most-streamed songs.`;

  const faq = [
    {
      question: `Who is the most streamed ${label} artist on Spotify?`,
      answer: `Among the ${label} artists we track, ${first.name} has the most streams, with ${formatStreams(first.totalTopTen)} across their ten biggest songs. Their single most-streamed track has ${formatStreams(first.biggestStreams)} plays.`,
    },
    {
      question: "How is this list ranked?",
      answer: `By the combined Spotify streams of each artist's ten most-streamed songs, from Kworb.net figures refreshed weekly. Genre tags come from Spotify, so an artist can appear under more than one genre.`,
    },
  ];

  const schema = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: `Most streamed ${label} artists on Spotify`,
      url: pageUrl,
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: artists.length,
        itemListOrder: "https://schema.org/ItemListOrderDescending",
        itemListElement: artists.slice(0, 25).map((a, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: a.name,
          url: `${baseUrl}/artist/${a.slug}`,
        })),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Top Songs", item: baseUrl },
        { "@type": "ListItem", position: 2, name: "Genres", item: `${baseUrl}/genre` },
        { "@type": "ListItem", position: 3, name: label, item: pageUrl },
      ],
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-bg-primary">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(schema) }}
      />
      <Header logoHref="/" asHeading={false} />

      <main className="flex-1 container mx-auto px-4 py-8 max-w-2xl space-y-8">
        <nav aria-label="Breadcrumb" className="text-xs text-text-faint font-sans">
          <Link prefetch={false} href="/" className="underline underline-offset-2">
            Home
          </Link>
          {" / "}
          <Link prefetch={false} href="/genre" className="underline underline-offset-2">
            Genres
          </Link>
          {" / "}
          <span>{label}</span>
        </nav>

        <div className="space-y-3">
          <h1 className="font-display text-2xl font-extrabold text-text-primary tracking-[-0.02em]">
            Most Streamed {label} Artists on Spotify
          </h1>
          <p className="text-sm text-text-secondary leading-relaxed">{intro}</p>
          <Link
            prefetch={false}
            href={`/artist/${first.slug}`}
            className="btn btn-primary inline-block text-sm"
          >
            Start with the {first.name} quiz
          </Link>
        </div>

        <section className="space-y-3">
          <h2 className="text-lg font-display font-semibold text-text-primary">
            {label} artists ranked by streams
          </h2>
          <div className="overflow-x-auto">
            {/* Styling sits on the table rather than on every cell: the
                biggest genres run past 100 rows, and per-cell class lists were
                most of the page weight, twice over once the RSC payload
                repeats them. */}
            <table className="w-full text-sm text-left tabular-nums [&_th]:py-1 [&_th]:pr-3 [&_th]:font-medium [&_td]:py-1.5 [&_td]:pr-3 [&_tbody_tr]:border-t [&_tbody_tr]:border-border-primary [&_td]:text-text-secondary [&_td:nth-child(n+3)]:text-right [&_th:nth-child(n+3)]:text-right [&_td:nth-child(4)]:hidden [&_th:nth-child(4)]:hidden sm:[&_td:nth-child(4)]:table-cell sm:[&_th:nth-child(4)]:table-cell [&_a]:text-text-primary [&_a]:underline [&_a]:underline-offset-2">
              <caption className="sr-only">
                {`${label} artists ranked by combined Spotify streams of their top 10 songs`}
              </caption>
              <thead>
                <tr className="text-text-muted font-sans">
                  <th scope="col">#</th>
                  <th scope="col">Artist</th>
                  <th scope="col">Top 10 streams</th>
                  <th scope="col">Followers</th>
                </tr>
              </thead>
              <tbody>
                {artists.map((a, i) => (
                  <tr key={a.slug}>
                    <td>{i + 1}</td>
                    <td>
                      <Link prefetch={false} href={`/artist/${a.slug}`}>
                        {a.name}
                      </Link>
                    </td>
                    <td>{formatStreams(a.totalTopTen)}</td>
                    <td>{a.followers ? formatFollowers(a.followers) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-text-faint font-sans">
            Stream figures from Kworb.net, refreshed weekly. Click an artist to
            play their top 10 quiz.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-display font-semibold text-text-primary">
            Frequently asked questions
          </h2>
          <dl className="space-y-4">
            {faq.map((entry) => (
              <div key={entry.question} className="space-y-1">
                <dt className="text-sm font-sans font-semibold text-text-primary">
                  {entry.question}
                </dt>
                <dd className="text-sm text-text-secondary leading-relaxed">
                  {entry.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {related.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-display font-semibold text-text-primary">
              Related genres
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {related.map((g) => (
                <Link
                  prefetch={false}
                  key={g.slug}
                  href={`/genre/${g.slug}`}
                  className="artist-card text-sm"
                >
                  {g.label}
                </Link>
              ))}
            </div>
            <p className="text-xs text-text-faint font-sans">
              Or{" "}
              <Link
                prefetch={false}
                href="/genre"
                className="underline underline-offset-2 text-mustard dark:text-mint"
              >
                see every genre
              </Link>
              .
            </p>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
