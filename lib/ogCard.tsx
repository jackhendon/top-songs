import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/**
 * Link preview images (Open Graph and Twitter), 1200 x 630. One template for
 * every page.
 *
 * Fonts are read from assets/og, so drawing an image needs no network. Plus
 * Jakarta Sans is the site's heading font (OFL licence).
 */

import { OG_SIZE } from "./ogSize";

export { OG_SIZE };

const COLORS = {
  bg: "#121212",
  card: "#1a1a1a",
  text: "#ffffff",
  muted: "#a0a0a0",
  accent: "#e29547",
  right: "#8a9e72",
  wrong: "#dc2626",
};

async function loadFonts() {
  const dir = join(process.cwd(), "assets/og");
  const [medium, extraBold] = await Promise.all([
    readFile(join(dir, "PlusJakartaSans-Medium.ttf")),
    readFile(join(dir, "PlusJakartaSans-ExtraBold.ttf")),
  ]);
  return [
    { name: "Jakarta", data: medium, weight: 500 as const, style: "normal" as const },
    { name: "Jakarta", data: extraBold, weight: 800 as const, style: "normal" as const },
  ];
}

/** Ten numbered empty slots in a row, like a small quiz board. */
export function QuizSlots() {
  return (
    <div style={{ display: "flex", gap: 12 }}>
      {Array.from({ length: 10 }, (_, i) => (
        <div
          key={i}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 96,
            height: 56,
            borderRadius: 10,
            border: "2px dashed #4a4a4a",
            background: COLORS.card,
            color: COLORS.accent,
            fontWeight: 800,
            fontSize: 26,
          }}
        >
          {i + 1}
        </div>
      ))}
    </div>
  );
}

/** A row of result squares, as in the share text. */
export function ResultSquares({ results }: { results: boolean[] }) {
  return (
    <div style={{ display: "flex", gap: 12 }}>
      {results.map((right, i) => (
        <div
          key={i}
          style={{
            display: "flex",
            width: 56,
            height: 56,
            borderRadius: 10,
            background: right ? COLORS.right : COLORS.wrong,
          }}
        />
      ))}
    </div>
  );
}

export async function renderOgCard(props: {
  eyebrow: string;
  title: string;
  subtitle: string;
  visual?: React.ReactNode;
  /** Shown in a circle on the right, for an artist's card. */
  initials?: string;
}): Promise<ImageResponse> {
  const fonts = await loadFonts();

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          background: COLORS.bg,
          color: COLORS.text,
          fontFamily: "Jakarta",
          padding: "56px 64px",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                display: "flex",
                width: 40,
                height: 40,
                borderRadius: 10,
                background: COLORS.accent,
                alignItems: "center",
                justifyContent: "center",
                color: COLORS.bg,
                fontWeight: 800,
                fontSize: 24,
              }}
            >
              10
            </div>
            <span style={{ fontSize: 28, fontWeight: 800, letterSpacing: -1 }}>
              Top Songs
            </span>
          </div>
          <span style={{ fontSize: 24, color: COLORS.muted, fontWeight: 500 }}>
            topsongs.io
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 18 }}>
            <span
              style={{
                fontSize: 24,
                fontWeight: 800,
                color: COLORS.accent,
                textTransform: "uppercase",
                letterSpacing: 2,
              }}
            >
              {props.eyebrow}
            </span>
            <span
              style={{
                fontSize: props.title.length > 34 ? 60 : 72,
                fontWeight: 800,
                lineHeight: 1.05,
                letterSpacing: -2,
              }}
            >
              {props.title}
            </span>
            <span style={{ fontSize: 30, color: COLORS.muted, fontWeight: 500, lineHeight: 1.3 }}>
              {props.subtitle}
            </span>
          </div>
          {props.initials && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 260,
                height: 260,
                borderRadius: 130,
                border: `6px solid ${COLORS.accent}`,
                background: COLORS.card,
                color: COLORS.accent,
                fontSize: 110,
                fontWeight: 800,
                letterSpacing: -4,
              }}
            >
              {props.initials}
            </div>
          )}
        </div>

        <div style={{ display: "flex", minHeight: 56 }}>{props.visual}</div>
      </div>
    ),
    { ...OG_SIZE, fonts },
  );
}
