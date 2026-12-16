import { OG_SIZE, QuizSlots, renderOgCard } from "@/lib/ogCard";

export const alt = "Top Songs: music games built on Spotify streaming data";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOgCard({
    eyebrow: "Free music games",
    title: "Can you name an artist's 10 biggest songs?",
    subtitle: "Nearly 3,000 artists, ranked by Spotify streams. Plus higher or lower and a daily challenge.",
    visual: <QuizSlots />,
  });
}
