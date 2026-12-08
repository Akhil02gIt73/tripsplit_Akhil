import type { Trip } from "./types";

type Listener = (trip: Trip) => void;

const globalBus = globalThis as unknown as {
  __tripsplitListeners?: Map<string, Set<Listener>>;
};

function getMap(): Map<string, Set<Listener>> {
  if (!globalBus.__tripsplitListeners) {
    globalBus.__tripsplitListeners = new Map();
  }
  return globalBus.__tripsplitListeners;
}

export function subscribeTripUpdates(tripId: string, listener: Listener): () => void {
  const map = getMap();
  let set = map.get(tripId);
  if (!set) {
    set = new Set();
    map.set(tripId, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) {
      map.delete(tripId);
    }
  };
}

export function publishTripUpdate(trip: Trip): void {
  const set = getMap().get(trip.id);
  if (!set) return;
  for (const listener of set) {
    try {
      listener(trip);
    } catch {
      // Ignore individual closed SSE subscriber errors
    }
  }
}
