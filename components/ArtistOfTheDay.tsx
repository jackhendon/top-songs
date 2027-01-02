"use client";

import Link from "next/link";
import ArtistBadge from "./ArtistBadge";

interface ArtistOfTheDayProps {
  slug: string;
  name: string;
  bio: string;
}

export default function ArtistOfTheDay({ slug, name, bio }: ArtistOfTheDayProps) {
  return (
    <div className="mb-6">
      <p className="text-sm text-text-muted mb-3 font-sans font-medium">
        Artist of the Day
      </p>
      <div className="card bg-card-surface p-4">
        <div className="flex items-center gap-4">
          <ArtistBadge name={name} size={64} />

          <div className="flex-1 min-w-0">
            <div className="font-display text-lg font-bold text-text-primary tracking-[-0.02em]">
              {name}
            </div>
            <p className="text-sm text-text-muted font-sans leading-snug mt-0.5">
              {bio}
            </p>
          </div>

          <Link prefetch={false}
            href={`/artist/${slug}`}
            className="btn btn-primary shrink-0 text-sm"
          >
            Play Now →
          </Link>
        </div>
      </div>
    </div>
  );
}
