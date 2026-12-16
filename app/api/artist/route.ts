import { NextRequest, NextResponse } from "next/server";
import { getArtistData } from "@/lib/getArtistData";
import { clientIp, rateLimit } from "@/lib/rateLimit";

// Every request either comes from an artist page, which sends the Spotify id
// from the snapshot, or from the home page's free-text search, which sends
// only a name. Searches cost a Spotify search plus a Kworb fetch and are the
// route's open-ended part, so they get a tighter budget of their own.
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
 * Trims, collapses whitespace and drops control characters, so trivially
 * different spellings of one name share one cache entry and one upstream call
 * instead of each creating a new one.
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

  // Spotify ids are 22-character base62. Validate rather than pass a
  // caller-supplied value straight into an upstream URL path.
  if (spotifyId && !/^[A-Za-z0-9]{22}$/.test(spotifyId)) {
    return errorResponse("Invalid artist id", 400);
  }

  if (!spotifyId) {
    const search = rateLimit("artist-search", ip, SEARCH_LIMIT_PER_MINUTE);
    if (search.limited) return tooMany(search.retryAfter);
  }

  try {
    // With an id, the name plays no part in the lookup, but it is part of the
    // cache key. Keying on the id alone stops `?id=X&name=<anything>` from
    // minting a fresh cache entry and a fresh Spotify call per request.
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
