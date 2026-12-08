import { NextRequest, NextResponse } from "next/server";
import { queryNominatim } from "@/lib/geocoding";

export const dynamic = "force-dynamic";

/**
 * Automatic Geocoding API (CITY_DIRECTORY fast-path + OpenStreetMap Nominatim).
 * Returns { found: false } gracefully on timeouts or rate limits so core flows never fail.
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  if (!q || q.length > 120) {
    return NextResponse.json(
      { found: false, error: "Query parameter 'q' must be between 1 and 120 characters." },
      { status: 400 }
    );
  }

  const result = await queryNominatim(q);
  if (!result) {
    return NextResponse.json({ found: false, result: null });
  }
  return NextResponse.json({ found: true, result });
}
