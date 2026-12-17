import { NextRequest, NextResponse } from "next/server";
import { buildChain } from "@/lib/higherLower";
import { clientIp, rateLimit } from "@/lib/rateLimit";

// A run fetches one chain, and "play again" fetches another. No player needs
// thirty a minute, but a script stuck in a loop would hit it.
const LIMIT_PER_MINUTE = 30;

/**
 * New chains for unlimited mode.
 *
 * The page is static and cached, and only the chain comes from here, so each
 * run costs one small function call. The track pool stays on the server,
 * because sending it to the browser would give away every answer.
 */
export async function GET(request: NextRequest) {
  const { limited, retryAfter } = rateLimit(
    "higher-lower",
    clientIp(request),
    LIMIT_PER_MINUTE,
  );
  if (limited) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      {
        status: 429,
        headers: { "Cache-Control": "no-store", "Retry-After": String(retryAfter) },
      },
    );
  }

  const requested = Number(request.nextUrl.searchParams.get("length") ?? 25);
  const length = Math.min(Math.max(Number.isFinite(requested) ? requested : 25, 5), 50);

  // Not seeded by date, so every unlimited run is different.
  const seed = `${Date.now()}-${Math.random()}`;
  const chain = buildChain(seed, length);

  if (chain.length === 0) {
    return NextResponse.json(
      { error: "No tracks available" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { chain },
    { headers: { "Cache-Control": "no-store" } },
  );
}
