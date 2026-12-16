import { MetadataRoute } from "next";
import { DIRECTORY_ARTISTS, assertAllSlugsRoutable } from "@/lib/slugValidation";
import { getArtistSnapshot, hasStats } from "@/lib/artistSnapshot";
import { ALL_GENRES } from "@/lib/genres";

const baseUrl =
  process.env.NEXT_PUBLIC_BASE_URL || "https://www.topsongs.io";

const DIRECTORY_PAGE_SIZE = 100;

export default function sitemap(): MetadataRoute.Sitemap {
  // Runs during the build, so a bad slug fails the deploy instead of putting a
  // broken URL in the sitemap.
  assertAllSlugsRoutable();

  // Only give lastmod when it is accurate, or search engines stop trusting it.
  // For artist pages it is the date the artist's data was last fetched. Other
  // pages get none.

  // Only artists with streaming data. The others are kept out of search
  // results, so they are not listed.
  const artistEntries = DIRECTORY_ARTISTS.filter(({ slug }) =>
    hasStats(getArtistSnapshot(slug)),
  ).map(({ slug }) => ({
    url: `${baseUrl}/artist/${slug}`,
    lastModified: getArtistSnapshot(slug)?.fetchedAt,
    priority: 0.8 as const,
  }));

  // Some artists are only linked from the directory, so list all its pages.
  const directoryPageCount = Math.ceil(
    DIRECTORY_ARTISTS.length / DIRECTORY_PAGE_SIZE,
  );
  const directoryEntries = Array.from(
    { length: directoryPageCount },
    (_, i) => ({
      url: i === 0 ? `${baseUrl}/directory` : `${baseUrl}/directory?page=${i + 1}`,
      priority: i === 0 ? (0.9 as const) : (0.5 as const),
    }),
  );

  return [
    {
      url: baseUrl,
      priority: 1.0,
    },
    ...directoryEntries,
    ...artistEntries,
    {
      // People search for both games ("higher or lower music game", "daily
      // music quiz"), so list them.
      url: `${baseUrl}/daily`,
      priority: 0.8,
    },
    {
      url: `${baseUrl}/higher-lower`,
      priority: 0.8,
    },
    // Genre pages, which link to artist pages and answer searches like
    // "biggest <genre> artists".
    {
      url: `${baseUrl}/genre`,
      priority: 0.7,
    },
    ...ALL_GENRES.map((genre) => ({
      url: `${baseUrl}/genre/${genre.slug}`,
      priority: 0.6,
    })),
    {
      url: `${baseUrl}/faq`,
      priority: 0.4,
    },
  ];
}
