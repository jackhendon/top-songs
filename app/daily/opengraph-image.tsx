import { OG_SIZE, ResultSquares, renderOgCard } from "@/lib/ogCard";

export const alt = "Top Songs Daily Challenge: higher or lower on Spotify streams";
export const size = OG_SIZE;
export const contentType = "image/png";

// Built once, not per day. The page is regenerated every minute, and a dated
// image would be regenerated with it; the puzzle number is in the share text.
export default function Image() {
  return renderOgCard({
    eyebrow: "Daily challenge",
    title: "Same 15 songs for everyone. One attempt.",
    subtitle: "Does each song have more Spotify streams than the last? Beat your friends' streak.",
    visual: (
      <ResultSquares
        results={[true, true, true, true, true, true, true, false]}
      />
    ),
  });
}
