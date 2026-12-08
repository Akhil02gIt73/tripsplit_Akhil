import type { GeocodeResult } from "./geocoding";
import { reconcileLegs } from "./route";
import { lookupCityGuide } from "./travelGuide";
import type { CurrencyCode, RouteStop, Trip } from "./types";
import { generateId, generateJoinCode } from "./utils";

export interface CreateTripInput {
  name: string;
  description?: string;
  origin: string;
  destination: string;
  intermediateStops?: string[];
  startDate: string;
  endDate: string;
  currency: CurrencyCode;
  creatorName: string;
  creatorEmail?: string;
}

/**
 * Single source of truth for constructing a new Trip document across both
 * server-side persistence (PostgreSQL / local file DB) and client-side cloud
 * adapters (Supabase / Firebase / local demo mode).
 */
export async function buildTripDocument(
  input: CreateTripInput,
  geocodeFn: (cityName: string) => Promise<GeocodeResult | null>
): Promise<Trip> {
  const now = new Date().toISOString();
  const id = generateId("trip");
  const adminId = generateId("mem");
  const creatorName = input.creatorName.trim() || "Trip Admin";
  const tripName = input.name.trim();

  const stopNames = [
    input.origin.trim(),
    ...(input.intermediateStops ?? []).map((s) => s.trim()).filter(Boolean),
    input.destination.trim(),
  ];

  const stops: RouteStop[] = await Promise.all(
    stopNames.map(async (rawName, idx) => {
      const guide = lookupCityGuide(rawName);
      const geo = guide ? null : await geocodeFn(rawName);
      const isOrigin = idx === 0;
      const isDestination = idx === stopNames.length - 1;
      return {
        id: `stop_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        name: guide ? guide.name : rawName,
        regionalName: guide?.regionalName ?? geo?.regionalName,
        order: idx,
        arrivalAt: isOrigin ? `${input.startDate}T08:00` : `${input.startDate}T12:00`,
        departureAt: isDestination
          ? `${input.endDate}T18:00`
          : `${input.startDate}T14:00`,
        durationLabel: isOrigin
          ? "Origin"
          : isDestination
            ? "Destination"
            : "1 day",
        notes: "",
        lat: guide?.lat ?? geo?.lat,
        lng: guide?.lng ?? geo?.lng,
      };
    })
  );

  const legs = reconcileLegs(stops, [], "car");

  return {
    id,
    name: tripName,
    description: input.description?.trim() || "",
    origin: stops[0]?.name || input.origin.trim(),
    destination: stops[stops.length - 1]?.name || input.destination.trim(),
    startDate: input.startDate,
    endDate: input.endDate,
    currency: input.currency,
    joinCode: generateJoinCode(),
    status: "active",
    closedAt: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
    members: [
      {
        id: adminId,
        name: creatorName,
        email: input.creatorEmail?.trim() || undefined,
        avatarColor: "#2563eb",
        role: "admin",
        status: "active",
        joinedAt: `${input.startDate}T08:00`,
        leftAt: null,
      },
    ],
    stops,
    legs,
    expenses: [],
    settlementPayments: [],
    announcements: [],
    polls: [],
    reviews: [],
    activity: [
      {
        id: generateId("act"),
        actorName: creatorName,
        action: `created "${tripName}" (${stops.map((s) => s.name).join(" → ")})`,
        timestamp: now,
        kind: "trip",
      },
    ],
  };
}
