"use client";

import Link from "next/link";
import { possessive } from "@/lib/format";
import type { FaqEntry } from "@/lib/artistCopy";

interface ArtistNotesProps {
  name: string;
  about: string;
  stats: string;
  faq: FaqEntry[];
  topTen: { rank: number; title: string; totalStreams: number }[];
  related: { slug: string; name: string }[];
  /** Genre pages this artist is on, worked out in page.tsx. */
  genres?: { slug: string; label: string }[];
}

/**
 * The text under the game on an artist page.
 *
 * It is a client component to keep the page small. It still renders on the
 * server, so the HTML is the same. But a server component's full markup is
 * sent a second time for hydration, while a client component only sends its
 * props, which here are plain strings. The short class names in globals.css
 * are for the same reason: Vercel bills artist pages per 8 KB of HTML.
 *
 * Only import helpers with no data here. Importing a value from lib/artistCopy
 * would put the whole artist list in the browser bundle. Types are fine.
 */
export default function ArtistNotes({
  name,
  about,
  stats,
  faq,
  topTen,
  related,
  genres = [],
}: ArtistNotesProps) {
  return (
    <section className="notes">
      <div className="notes-block">
        <h1 className="notes-h1">
          {possessive(name)} Most Streamed Songs: Top 10 Quiz
        </h1>
        <p className="notes-p">
          Guess {possessive(name)} ten most-streamed songs on Spotify in as few
          guesses as you can. Every answer is ranked by estimated Spotify
          streams, not by opinion.
        </p>
      </div>

      <div className="notes-block">
        <h2 className="notes-h2">About {name}</h2>
        <p className="notes-p">{about}</p>
      </div>

      <div className="notes-block">
        <h2 className="notes-h2">{name} on Spotify</h2>
        <p className="notes-p">{stats}</p>

        {/* Native <details>, collapsed on load. Google indexes the content
            inside it, and nothing is hidden with CSS. The answers are
            already in the /api/artist response that the game fetches, so
            putting them in the markup adds no new way to cheat. */}
        <details className="card p-4">
          <summary className="cursor-pointer text-sm font-sans font-semibold text-text-primary">
            Show the full top 10 (spoilers)
          </summary>
          <div className="mt-4 overflow-x-auto">
            <table className="top-ten">
              <caption className="sr-only">
                {possessive(name)} ten most-streamed songs on Spotify, by total
                play count
              </caption>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Song</th>
                  <th scope="col">Streams</th>
                </tr>
              </thead>
              <tbody>
                {topTen.map((track) => (
                  <tr key={track.rank}>
                    <td>{track.rank}</td>
                    <td>{track.title}</td>
                    <td>{track.totalStreams.toLocaleString("en-GB")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 notes-small">
              Stream figures from Kworb.net, refreshed weekly.
            </p>
          </div>
        </details>
      </div>

      <div className="notes-block">
        <h2 className="notes-h2">Frequently asked questions</h2>
        <dl className="faq">
          {faq.map((entry) => (
            <div key={entry.question}>
              <dt>{entry.question}</dt>
              <dd>
                {entry.spoiler ? (
                  // The answer names tracks, so it stays collapsed. Search
                  // engines can still read it.
                  <details>
                    <summary>Show answer (spoiler)</summary>
                    <p>{entry.answer}</p>
                  </details>
                ) : (
                  entry.answer
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="notes-block">
        <h2 className="notes-h2">Similar artists</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {related.map(({ slug: s, name: n }) => (
            <Link prefetch={false}
              key={s}
              href={`/artist/${s}`}
              className="artist-card text-sm"
            >
              {n}
            </Link>
          ))}
        </div>
        {genres.length > 0 && (
          <p className="notes-small">
            More in{" "}
            {genres.map((g, i) => (
              <span key={g.slug}>
                {i > 0 && ", "}
                <Link prefetch={false}
                  href={`/genre/${g.slug}`}
                  className="underline underline-offset-2 text-mustard dark:text-mint"
                >
                  {g.label}
                </Link>
              </span>
            ))}
            .
          </p>
        )}
        <p className="notes-small">
          Or{" "}
          <Link prefetch={false}
            href="/directory"
            className="underline underline-offset-2 text-mustard dark:text-mint"
          >
            browse the full artist directory
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
