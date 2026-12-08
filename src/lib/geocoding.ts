import { lookupCityGuide } from "./travelGuide";

export interface GeocodeResult {
  lat: number;
  lng: number;
  englishName?: string;
  regionalName?: string;
  displayName?: string;
  source: "directory" | "nominatim";
}

const MAX_CACHE_ENTRIES = 500;
const memoryCache = new Map<string, GeocodeResult | null>();

function setCacheEntry(key: string, value: GeocodeResult | null): void {
  if (memoryCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) {
      memoryCache.delete(oldestKey);
    }
  }
  memoryCache.set(key, value);
}

interface NominatimHit {
  lat?: string;
  lon?: string;
  display_name?: string;
  name?: string;
  namedetails?: Record<string, string>;
}

/**
 * Parse a Nominatim JSON result into a clean GeocodeResult.
 */
function parseNominatimHit(hit: NominatimHit | undefined): GeocodeResult | null {
  if (!hit?.lat || !hit?.lon) return null;
  const lat = Number.parseFloat(hit.lat);
  const lng = Number.parseFloat(hit.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const englishName = hit.namedetails?.["name:en"] || hit.name || undefined;
  const localName = hit.namedetails?.["name"] || hit.name || undefined;
  const regionalName =
    localName && englishName && localName.toLowerCase() !== englishName.toLowerCase()
      ? localName
      : undefined;

  return {
    lat: Math.round(lat * 100000) / 100000,
    lng: Math.round(lng * 100000) / 100000,
    englishName,
    regionalName,
    displayName: hit.display_name,
    source: "nominatim",
  };
}

/**
 * Query OpenStreetMap Nominatim directly (used on the server API route and as
 * a static-export fallback when /api/geocode is unavailable).
 */
export async function queryNominatim(
  cityName: string,
  fetchImpl: typeof fetch = fetch
): Promise<GeocodeResult | null> {
  const q = cityName.trim();
  if (!q) return null;

  const cacheKey = q.toLowerCase();
  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey) ?? null;
  }

  // Fast offline-safe check against built-in CITY_DIRECTORY first
  const guide = lookupCityGuide(q);
  if (guide) {
    const dirResult: GeocodeResult = {
      lat: guide.lat,
      lng: guide.lng,
      englishName: guide.name,
      regionalName: guide.regionalName,
      displayName: `${guide.name} (${guide.languageLabel})`,
      source: "directory",
    };
    setCacheEntry(cacheKey, dirResult);
    return dirResult;
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&namedetails=1&accept-language=en&q=${encodeURIComponent(q)}`;
    const res = await fetchImpl(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "TripSplit/1.0 (Collaborative Group Trip Planner)",
      },
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) return null;
    const hits = (await res.json()) as NominatimHit[];
    const parsed = parseNominatimHit(hits?.[0]);
    if (parsed) {
      setCacheEntry(cacheKey, parsed);
    }
    return parsed;
  } catch {
    // Graceful fallback: never block stop creation if Nominatim is rate-limited or offline
    return null;
  }
}

/**
 * Client-side geocoder:
 * 1. Instant match against CITY_DIRECTORY (zero network latency)
 * 2. Calls /api/geocode (server-cached OpenStreetMap Nominatim)
 * 3. Falls back directly to Nominatim if running as a pure static export
 */
export async function geocodeStopClient(
  cityName: string
): Promise<GeocodeResult | null> {
  const q = cityName.trim();
  if (!q) return null;

  const cacheKey = q.toLowerCase();
  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey) ?? null;
  }

  const guide = lookupCityGuide(q);
  if (guide) {
    const dirResult: GeocodeResult = {
      lat: guide.lat,
      lng: guide.lng,
      englishName: guide.name,
      regionalName: guide.regionalName,
      displayName: `${guide.name} (${guide.languageLabel})`,
      source: "directory",
    };
    setCacheEntry(cacheKey, dirResult);
    return dirResult;
  }

  try {
    const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
    if (res.ok) {
      const data = (await res.json()) as { found?: boolean; result?: GeocodeResult };
      if (data.found && data.result) {
        setCacheEntry(cacheKey, data.result);
        return data.result;
      }
      return null;
    }
  } catch {
    // Try direct Nominatim fallback in static-export environments
  }

  return queryNominatim(q);
}

export function clearGeocodeCache(): void {
  memoryCache.clear();
}
