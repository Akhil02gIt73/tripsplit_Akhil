import { NextRequest, NextResponse } from "next/server";
import { getStopSuggestions } from "@/lib/travelGuide";

export const dynamic = "force-dynamic";

/**
 * Stop Travel & Food Suggestions API (Spec Section 7 & 9.8).
 * Strictly for travel suggestions — NEVER used for money or settlement calculations.
 * Uses optional GEMINI_API_KEY when present, with graceful fallback to curated built-in guide.
 */
export async function GET(req: NextRequest) {
  const stop = req.nextUrl.searchParams.get("stop")?.trim() || "";
  if (!stop) {
    return NextResponse.json({ error: "Missing stop query parameter" }, { status: 400 });
  }

  const fallback = getStopSuggestions(stop);
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || fallback.source === "curated") {
    return NextResponse.json(fallback);
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Return ONLY valid JSON (no markdown) for the travel stop "${stop}" with keys: tagline (string, max 10 words), mustVisit (array of 4 short place names), localFood (array of 4 short dish names), bestTip (1 concise sentence for a group of friends).`,
                },
              ],
            },
          ],
        }),
        signal: AbortSignal.timeout(4500),
      }
    );

    if (!res.ok) return NextResponse.json(fallback);
    const data = await res.json();
    const text: string =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const cleaned = text.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleaned);
    if (
      typeof parsed?.tagline === "string" &&
      Array.isArray(parsed?.mustVisit) &&
      Array.isArray(parsed?.localFood)
    ) {
      return NextResponse.json({
        tagline: parsed.tagline,
        mustVisit: parsed.mustVisit.slice(0, 4),
        localFood: parsed.localFood.slice(0, 4),
        bestTip: typeof parsed.bestTip === "string" ? parsed.bestTip : fallback.bestTip,
        source: "gemini",
      });
    }
    return NextResponse.json(fallback);
  } catch {
    // Graceful fallback if API limit, timeout, or network error occurs
    return NextResponse.json(fallback);
  }
}
