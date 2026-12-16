import { OG_SIZE, ResultSquares, renderOgCard } from "@/lib/ogCard";

export const alt = "Top Songs Higher or Lower: guess which song has more Spotify streams";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOgCard({
    eyebrow: "Higher or lower",
    title: "Which song has more Spotify streams?",
    subtitle: "1,750 of the most-played tracks ever. Keep going until you call one wrong.",
    visual: (
      <ResultSquares
        results={[true, true, true, true, true, true, true, true, true, true, true, false]}
      />
    ),
  });
}
