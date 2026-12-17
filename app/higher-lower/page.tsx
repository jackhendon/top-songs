import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import HigherLowerGame from "@/components/HigherLowerGame";
import GameSchema from "@/components/GameSchema";
import { getPool } from "@/lib/higherLower";

// Fully static. The game fetches its tracks from /api/higher-lower, so each
// visitor gets a different run.

export const metadata: Metadata = {
  title: "Higher or Lower: Spotify Streams | Top Songs",
  description:
    "Does this song have more Spotify streams than the last? Build a streak across 1,750 of the most-played tracks ever. Free, unlimited, no sign-up.",
  alternates: { canonical: "/higher-lower" },
  openGraph: {
    siteName: "Top Songs",
    type: "website",
    url: "/higher-lower",
    title: "Higher or Lower: Spotify Streams",
    description: "Does this song have more Spotify streams than the last? Build a streak across the most-played tracks ever.",
  },
};

const FAQ = [
  {
    question: "How are the stream counts worked out?",
    answer:
      "They come from Kworb.net, which estimates each track's all-time total from how long it spent in Spotify's daily top 200. Spotify does not publish exact play counts, so these are estimates, not official figures. We show Kworb's numbers as they are.",
  },
  {
    question: "How often do the numbers change?",
    answer:
      "Every week. Stream counts only go up, so two close tracks can swap places over time.",
  },
  {
    question: "Which songs can come up?",
    answer:
      "Tracks with over 300 million streams, by artists with at least 10 million Spotify followers. Each run stays within one music scene, because comparing a song you know with one you have never heard of is just a guess.",
  },
  {
    question: "What counts as a good streak?",
    answer:
      "The two tracks are always between 1.2 and 3 times apart, so there are no near-ties and no easy calls. Guessing gets each one right half the time, so a random streak of 10 happens about once in a thousand runs.",
  },
];

export default function HigherLowerPage() {
  const poolSize = getPool().length;

  return (
    <div className="min-h-screen flex flex-col bg-bg-primary">
      <GameSchema
        name="Higher or Lower: Spotify Streams"
        description="Guess whether each song has more or fewer Spotify streams than the last, and build a streak."
        path="/higher-lower"
        faq={FAQ}
      />
      <Header logoHref="/" showNewArtist asHeading={false} />

      <main className="flex-1 container mx-auto px-4 py-8 max-w-2xl">
        <div className="mb-6">
          <h1 className="font-display text-2xl font-extrabold text-text-primary mb-1">
            Higher or Lower
          </h1>
          <p className="text-sm text-text-muted font-sans">
            Does the next song have more or fewer Spotify streams? Keep going
            until you call one wrong.
          </p>
        </div>

        <HigherLowerGame mode="unlimited" chain={[]} />

        <section className="mt-10 space-y-6">
          <div className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-text-primary">
              No song titles to remember
            </h2>
            <p className="text-sm text-text-secondary font-sans leading-relaxed">
              The artist quiz asks you to recall a specific artist&apos;s ten
              biggest tracks, which you either can or cannot do. This asks
              something easier and stranger: not what a song is called, but how
              many people have played it. You are not being tested on memory,
              you are being asked to guess at scale, and almost nobody has good
              intuition for the difference between 600 million plays and 1.4
              billion.
            </p>
            <p className="text-sm text-text-secondary font-sans leading-relaxed">
              The surprises are the point. A song that defined a summer can sit
              below an album track nobody talks about, because playlists and
              streaming habits do not care what was culturally significant.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-text-primary">
              How the pairs are chosen
            </h2>
            <p className="text-sm text-text-secondary font-sans leading-relaxed">
              The pool is {poolSize.toLocaleString("en-GB")} tracks, every one
              past 300 million Spotify streams, drawn from artists with 10
              million or more followers. Between them they account for over 2
              trillion plays.
            </p>
            <p className="text-sm text-text-secondary font-sans leading-relaxed">
              Consecutive tracks are always between 1.2 and 3 times apart. Wider
              than that and the answer is obvious; closer and it is a toss-up
              rather than a judgement. The same artist never appears twice in a
              row either, since ranking two songs within one discography is a
              different and easier question.
            </p>
            <p className="text-sm text-text-secondary font-sans leading-relaxed">
              A run also stays within one musical scene. Mixing them produced
              pairs like a chart-topping reggaeton track against a stadium rock
              single, which is not a hard question so much as an unanswerable
              one, and it was unanswerable in both directions depending on what
              you happen to listen to.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-text-primary">
              Frequently asked questions
            </h2>
            <dl className="space-y-4">
              {FAQ.map((entry) => (
                <div key={entry.question} className="space-y-1">
                  <dt className="text-sm font-sans font-semibold text-text-primary">
                    {entry.question}
                  </dt>
                  <dd className="text-sm text-text-secondary font-sans leading-relaxed">
                    {entry.answer}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <p className="text-sm text-text-muted font-sans">
            Playing for a score?{" "}
            <Link prefetch={false}
              href="/daily"
              className="underline underline-offset-2 text-mustard dark:text-mint"
            >
              Try today&apos;s daily challenge
            </Link>
            , where everyone gets the same chain and one attempt. Or{" "}
            <Link prefetch={false}
              href="/directory"
              className="underline underline-offset-2 text-mustard dark:text-mint"
            >
              guess an artist&apos;s top 10
            </Link>{" "}
            from nearly 3,000 artists.
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}
