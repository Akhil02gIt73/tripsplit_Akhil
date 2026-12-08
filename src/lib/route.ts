import type { RouteLeg, RouteStop, TravelMode } from "./types";
import { estimateLegMetrics } from "./travelGuide";

export const TRAVEL_MODE_META: Record<
  TravelMode,
  {
    label: string;
    shortLabel: string;
    color: string;
    bgClass: string;
    textClass: string;
    dashArray?: string;
    avgSpeedKmh: number;
  }
> = {
  car: {
    label: "Car / Cab",
    shortLabel: "Cab",
    color: "#2563eb",
    bgClass: "bg-blue-50 border-blue-200",
    textClass: "text-blue-700",
    avgSpeedKmh: 55,
  },
  bus: {
    label: "Bus",
    shortLabel: "Bus",
    color: "#ea580c",
    bgClass: "bg-orange-50 border-orange-200",
    textClass: "text-orange-700",
    avgSpeedKmh: 45,
  },
  train: {
    label: "Train",
    shortLabel: "Train",
    color: "#0d9488",
    bgClass: "bg-teal-50 border-teal-200",
    textClass: "text-teal-700",
    dashArray: "8 6",
    avgSpeedKmh: 72,
  },
  flight: {
    label: "Flight",
    shortLabel: "Flight",
    color: "#7c3aed",
    bgClass: "bg-violet-50 border-violet-200",
    textClass: "text-violet-700",
    dashArray: "4 8",
    avgSpeedKmh: 620,
  },
  bike: {
    label: "Bike / Two-wheeler",
    shortLabel: "Bike",
    color: "#d97706",
    bgClass: "bg-amber-50 border-amber-200",
    textClass: "text-amber-700",
    avgSpeedKmh: 42,
  },
  walking: {
    label: "Walking",
    shortLabel: "Walk",
    color: "#16a34a",
    bgClass: "bg-emerald-50 border-emerald-200",
    textClass: "text-emerald-700",
    dashArray: "2 6",
    avgSpeedKmh: 4.5,
  },
};

export const ALL_TRAVEL_MODES: TravelMode[] = [
  "car",
  "bus",
  "train",
  "flight",
  "bike",
  "walking",
];

/**
 * Reconcile legs whenever stops are added, inserted in the middle, removed, or reordered.
 * Preserves existing travel modes for any consecutive pair (fromStopId -> toStopId) that still exists,
 * and inherits a sensible mode (e.g. previous leg's mode or 'car') for newly created pairs.
 */
export function reconcileLegs(
  orderedStops: RouteStop[],
  existingLegs: RouteLeg[],
  fallbackMode: TravelMode = "car"
): RouteLeg[] {
  const existingByPair = new Map<string, RouteLeg>();
  const existingByFrom = new Map<string, RouteLeg>();
  for (const leg of existingLegs) {
    existingByPair.set(`${leg.fromStopId}->${leg.toStopId}`, leg);
    existingByFrom.set(leg.fromStopId, leg);
  }

  const nextLegs: RouteLeg[] = [];
  for (let i = 0; i < orderedStops.length - 1; i++) {
    const from = orderedStops[i];
    const to = orderedStops[i + 1];
    const exact = existingByPair.get(`${from.id}->${to.id}`);
    if (exact) {
      const metrics = estimateLegMetrics(from, to, exact.mode);
      nextLegs.push({
        ...exact,
        distanceKm: exact.distanceKm ?? metrics.distanceKm,
        estimatedDuration: exact.estimatedDuration || metrics.estimatedDuration,
      });
    } else {
      const inheritedMode = existingByFrom.get(from.id)?.mode ?? fallbackMode;
      const metrics = estimateLegMetrics(from, to, inheritedMode);
      nextLegs.push({
        id: `leg_${from.id}_${to.id}`,
        fromStopId: from.id,
        toStopId: to.id,
        mode: inheritedMode,
        distanceKm: metrics.distanceKm,
        estimatedDuration: metrics.estimatedDuration,
      });
    }
  }
  return nextLegs;
}

/**
 * Insert a new stop at a specific index (0 = new origin, stops.length = new destination,
 * or 1..stops.length-1 = between two existing stops), re-indexing order and reconciling legs.
 */
export function insertStopAtIndex(
  stops: RouteStop[],
  legs: RouteLeg[],
  newStop: Omit<RouteStop, "order">,
  insertIndex: number
): { stops: RouteStop[]; legs: RouteLeg[] } {
  const sorted = [...stops].sort((a, b) => a.order - b.order);
  const clamped = Math.max(0, Math.min(insertIndex, sorted.length));
  const nextStops = [
    ...sorted.slice(0, clamped),
    { ...newStop, order: clamped },
    ...sorted.slice(clamped),
  ].map((s, idx) => ({ ...s, order: idx }));

  // If inserted between prev and next, inherit the replaced leg's travel mode for both halves
  let inheritedMode: TravelMode = "car";
  if (clamped > 0 && clamped < sorted.length) {
    const prevStop = sorted[clamped - 1];
    const nextStop = sorted[clamped];
    const oldLeg = legs.find(
      (l) => l.fromStopId === prevStop.id && l.toStopId === nextStop.id
    );
    if (oldLeg) inheritedMode = oldLeg.mode;
  }

  const nextLegs = reconcileLegs(nextStops, legs, inheritedMode);
  return { stops: nextStops, legs: nextLegs };
}

/**
 * Reorder a stop from `fromIndex` to `toIndex` and reconcile all legs cleanly.
 */
export function reorderStops(
  stops: RouteStop[],
  legs: RouteLeg[],
  fromIndex: number,
  toIndex: number
): { stops: RouteStop[]; legs: RouteLeg[] } {
  const sorted = [...stops].sort((a, b) => a.order - b.order);
  if (
    fromIndex < 0 ||
    fromIndex >= sorted.length ||
    toIndex < 0 ||
    toIndex >= sorted.length ||
    fromIndex === toIndex
  ) {
    return { stops: sorted, legs };
  }
  const [moved] = sorted.splice(fromIndex, 1);
  sorted.splice(toIndex, 0, moved);
  const reindexed = sorted.map((s, idx) => ({ ...s, order: idx }));
  const nextLegs = reconcileLegs(reindexed, legs);
  return { stops: reindexed, legs: nextLegs };
}

/**
 * Remove a stop by ID and reconcile connecting legs.
 */
export function removeStopById(
  stops: RouteStop[],
  legs: RouteLeg[],
  stopId: string
): { stops: RouteStop[]; legs: RouteLeg[] } {
  const sorted = [...stops]
    .sort((a, b) => a.order - b.order)
    .filter((s) => s.id !== stopId)
    .map((s, idx) => ({ ...s, order: idx }));

  const nextLegs = reconcileLegs(sorted, legs);
  return { stops: sorted, legs: nextLegs };
}

/**
 * Update the travel mode between two stops and refresh estimated travel time.
 */
export function updateLegMode(
  stops: RouteStop[],
  legs: RouteLeg[],
  legId: string,
  newMode: TravelMode
): RouteLeg[] {
  const stopMap = new Map(stops.map((s) => [s.id, s]));
  return legs.map((leg) => {
    if (leg.id !== legId) return leg;
    const from = stopMap.get(leg.fromStopId);
    const to = stopMap.get(leg.toStopId);
    const metrics = from && to ? estimateLegMetrics(from, to, newMode) : {};
    return {
      ...leg,
      mode: newMode,
      estimatedDuration: metrics.estimatedDuration ?? leg.estimatedDuration,
      distanceKm: metrics.distanceKm ?? leg.distanceKm,
    };
  });
}
