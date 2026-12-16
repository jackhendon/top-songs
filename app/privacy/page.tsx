import Link from "next/link";
import AnalyticsPreference from "@/components/AnalyticsPreference";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export const metadata = {
  title: "Privacy Policy - Top Songs",
  alternates: { canonical: "/privacy" },
  robots: { index: false, follow: true },
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-bg-primary">
      <Header logoHref="/" showNewArtist asHeading={false} />

      <main className="flex-1 container mx-auto px-4 py-8 max-w-2xl">
        <h1 className="font-display text-2xl font-extrabold text-text-primary mb-6">
          Privacy Policy
        </h1>

        <p className="text-xs text-text-muted font-sans mb-6">
          Last updated: 16 December 2026
        </p>

        <div className="space-y-6 text-sm text-text-secondary font-sans leading-relaxed">
          <section>
            <h2 className="font-display text-lg font-bold text-text-primary mb-2">
              What we collect
            </h2>
            <p>
              Top Songs uses{" "}
              <a
                href="https://posthog.com/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-mustard dark:text-mint underline underline-offset-2"
              >
                PostHog
              </a>{" "}
              for anonymous analytics. PostHog may collect your IP address,
              approximate location, browser type, and pages visited. No
              accounts or cookies are required to use this site.
            </p>
            <p>
              We also record how the game is played, so we can see which
              artists are popular and whether rounds are too hard: which artist
              you picked, how many guesses and hints you used, how long a round
              took, whether you finished or gave up, and how long each guess
              was. We do not send the text you type into the guess box.
            </p>
            <p>
              Analytics run in a cookieless mode. PostHog keeps its session
              identifier in <code>sessionStorage</code>, which your browser
              discards when the tab closes. The one piece of analytics data
              that outlives the tab is a visit count in your browser&apos;s
              localStorage (listed below): how many times you have visited and
              the dates of your first and latest visit, with no identifier.
              Each analytics event says whether you have been before, how many
              times, and how many days since your first visit, but nothing that
              links one visit to another. We do not set cookies, we do not
              build a profile that follows you between visits, and we do not
              share anything with advertisers.
            </p>
            <p>
              Because no persistent identifier is stored, we rely on legitimate
              interest under UK GDPR rather than consent, as permitted for
              measurement that does not track individuals. You can opt out at
              any time and the choice is remembered:
            </p>
            <AnalyticsPreference />
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-text-primary mb-2">
              Local storage
            </h2>
            <p>
              We store a small amount of data in your browser&apos;s
              localStorage to improve your experience:
            </p>
            <ul className="list-disc list-inside mt-2 space-y-1 text-text-muted">
              <li>
                <span className="text-text-secondary">Theme preference:</span>{" "}
                light or dark mode
              </li>
              <li>
                <span className="text-text-secondary">Game history:</span>{" "}
                artists played, scores, and outcomes
              </li>
              <li>
                <span className="text-text-secondary">Analytics opt-out:</span>{" "}
                set only if you choose to opt out above
              </li>
              <li>
                <span className="text-text-secondary">Daily challenge result:</span>{" "}
                your streak for each day you play the daily, so it can be shown
                back to you instead of letting you replay a puzzle that is meant
                to be one attempt
              </li>
              <li>
                <span className="text-text-secondary">Visit count:</span> how
                many times you have visited and the dates of your first and most
                recent visit, so we can tell how many people come back. It is a
                count and two dates, not an identifier, and it is never used to
                recognise you individually
              </li>
            </ul>
            <p className="mt-2">
              Apart from the visit count, which is attached to analytics events
              as described above, this data never leaves your device. Opting
              out of analytics deletes the visit count. You can clear the rest
              at any time
              from your browser settings or the{" "}
              <Link prefetch={false}
                href="/profile"
                className="text-mustard dark:text-mint underline underline-offset-2"
              >
                profile page
              </Link>
              .
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-text-primary mb-2">
              Third-party services
            </h2>
            <p>
              PostHog is the only third-party service that receives data from
              your visit. You can read their privacy policy at{" "}
              <a
                href="https://posthog.com/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-mustard dark:text-mint underline underline-offset-2"
              >
                posthog.com/privacy
              </a>
              . Data retention follows PostHog&apos;s standard policy.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-text-primary mb-2">
              No cookies
            </h2>
            <p>
              This site does not set any cookies. Analytics are handled via
              PostHog&apos;s cookieless mode. Analytics requests are sent to a
              path on topsongs.io and forwarded to PostHog from our server, so
              your browser never contacts a third-party analytics domain
              directly. PostHog still receives the event, including your IP
              address; the routing stops ad blockers dropping the request, it
              does not stop PostHog from being a recipient.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-text-primary mb-2">
              Contact
            </h2>
            <p>
              If you have questions about this policy, reach out via email at
              dev@topsongs.io.
            </p>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
