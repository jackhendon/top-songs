"use client";

import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

// A client component on purpose. Without a not-found file, Next.js inlines its
// default 404 tree, styles and all, into the flight data of every page on the
// site (~1.2 KB each). As a client component it is serialised as a one-line
// module reference instead, and the markup only renders on an actual 404.
export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-bg-primary">
      <title>Page not found - Top Songs</title>
      <Header asHeading={false} />
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-display font-extrabold text-text-primary tracking-[-0.02em]">
          Page not found
        </h1>
        <p className="text-sm text-text-secondary">
          That page does not exist, or the artist is not in the directory yet.
        </p>
        <p className="text-sm">
          <Link
            prefetch={false}
            href="/directory"
            className="underline underline-offset-2 text-mustard dark:text-mint"
          >
            Browse all artists
          </Link>
          {" or "}
          <Link
            prefetch={false}
            href="/"
            className="underline underline-offset-2 text-mustard dark:text-mint"
          >
            go to the home page
          </Link>
          .
        </p>
      </main>
      <Footer />
    </div>
  );
}
