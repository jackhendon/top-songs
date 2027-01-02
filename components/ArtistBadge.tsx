import { artistInitials, badgeTone } from "@/lib/artistBadge";

const SIZES = {
  40: "w-10 h-10 text-sm",
  48: "w-12 h-12 text-base",
  64: "w-16 h-16 text-xl",
} as const;

const TONES = [
  "bg-mustard/20 dark:bg-mustard/25",
  "bg-sage/30 dark:bg-sage/25",
  "bg-mint-secondary/25 dark:bg-mint/20",
  "bg-bg-muted",
];

/**
 * A coloured circle with the artist's initials, the same every time for the
 * same artist. Hidden from screen readers, because the name is always next to
 * it.
 */
export default function ArtistBadge({
  name,
  size = 40,
}: {
  name: string;
  size?: keyof typeof SIZES;
}) {
  return (
    <div
      aria-hidden="true"
      className={`${SIZES[size]} ${TONES[badgeTone(name, TONES.length)]} rounded-full flex items-center justify-center shrink-0 font-display font-extrabold text-text-primary select-none`}
      style={{ border: "2px solid var(--raw-card-border)" }}
    >
      {artistInitials(name)}
    </div>
  );
}
