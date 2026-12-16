import type { Metadata } from "next";

// Game history is stored in the browser, so crawlers see an empty page. Keep
// it out of search results.
export const metadata: Metadata = {
  title: "Your Games - Top Songs",
  robots: { index: false, follow: true },
};

export default function ProfileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
