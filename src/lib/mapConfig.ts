import type { RouteStop } from "./types";
import { lookupCityGuide } from "./travelGuide";

export type MapStyleId = "osm" | "topo";

export interface MapStyleConfig {
  label: string;
  url: string;
  attribution: string;
}

/**
 * Canonical map tile styles shared by RouteMap and MapPinPickerModal.
 */
export const MAP_STYLES: Record<MapStyleId, MapStyleConfig> = {
  osm: {
    label: "Street",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors",
  },
  topo: {
    label: "Terrain",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors, SRTM | &copy; OpenTopoMap",
  },
};

export const DEFAULT_MAP_CENTER: [number, number] = [26.4, 75.1];
export const MAP_MIN_ZOOM = 2;
export const MAP_MAX_ZOOM = 16;

/**
 * Resolve numeric [lat, lng] coordinates for a stop using explicit stop coords,
 * then CITY_DIRECTORY, then optional runtime-geocoded coordinates map.
 */
export function resolveStopCoordinates(
  stop: Pick<RouteStop, "id" | "name" | "lat" | "lng">,
  fallbackMap?: Record<string, [number, number]>
): [number, number] | null {
  const guide = lookupCityGuide(stop.name);
  const fallback = fallbackMap?.[stop.id];
  const lat = stop.lat ?? guide?.lat ?? fallback?.[0];
  const lng = stop.lng ?? guide?.lng ?? fallback?.[1];
  if (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)
  ) {
    return [lat, lng];
  }
  return null;
}
