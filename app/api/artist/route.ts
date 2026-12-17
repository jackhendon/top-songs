import { NextRequest, NextResponse } from "next/server";
import { getArtistData } from "@/lib/getArtistData";
import { clientIp, rateLimit } from "@/lib/rateLimit";

// Artist pages send a Spotify ID from the snapshot. The home page search sends
// only a name, which costs a Spotify search as well as a Kworb fetch, so name
// searches get a lower limit of their own.
const LIMIT_PER_MINUTE = 30;
const SEARCH_LIMIT_PER_MINUTE = 10;

// The longest artist name in the catalogue is 45 characters.
const MAX_NAME_LENGTH = 100;

const NO_STORE = { "Cache-Control": "no-store" };

function errorResponse(message: string, status: number, headers = {}) {
  return NextResponse.json(
    { error: message },
    { status, headers: { ...NO_STORE, ...headers } },
  );
}

/**
 * Trims, collapses spaces and drops control characters, so small differences
 * in a name share one cache entry and one upstream call.
 */
function normaliseName(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function tooMany(retryAfter: number) {
  return errorResponse("Too many requests. Please try again later.", 429, {
    "Retry-After": String(retryAfter),
  });
}

export async function GET(request: NextRequest) {
  const ip = clientIp(request);
  const overall = rateLimit("artist", ip, LIMIT_PER_MINUTE);
  if (overall.limited) return tooMany(overall.retryAfter);

  const searchParams = request.nextUrl.searchParams;
  const rawName = searchParams.get("name");
  const spotifyId = searchParams.get("id");

  if (!rawName || rawName.length > MAX_NAME_LENGTH * 2) {
    return errorResponse("Artist name is required", 400);
  }
  const artistName = normaliseName(rawName);
  if (!artistName || artistName.length > MAX_NAME_LENGTH) {
    return errorResponse("Artist name is required", 400);
  }

  // Spotify IDs are 22 letters and digits. Check it before putting it in a
  // URL.
  if (spotifyId && !/^[A-Za-z0-9]{22}$/.test(spotifyId)) {
    return errorResponse("Invalid artist id", 400);
  }

  if (!spotifyId) {
    const search = rateLimit("artist-search", ip, SEARCH_LIMIT_PER_MINUTE);
    if (search.limited) return tooMany(search.retryAfter);
  }

  try {
    // With an ID the name is not used, so leave it out of the cache key.
    // Otherwise `?id=X&name=<anything>` would make a new Spotify call each
    // time.
    const data = spotifyId
      ? await getArtistData(spotifyId, spotifyId)
      : await getArtistData(artistName);
    return NextResponse.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    if (message.includes("not found")) {
      return errorResponse("Artist not found", 404);
    }

    console.error("Artist data error:", error);
    return errorResponse("Failed to fetch artist data", 500);
  }
}
