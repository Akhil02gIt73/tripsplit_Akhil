"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  where,
  type Firestore,
} from "firebase/firestore";
import { createRajasthanDemoTrip, DEMO_TRIP_ID } from "./demoData";
import { applyTripAction, type TripAction } from "./mutations";
import { reconcileLegs } from "./route";
import { lookupCityGuide } from "./travelGuide";
import { geocodeStopClient } from "./geocoding";
import type { CurrencyCode, RouteStop, StorageMode, Trip } from "./types";

const LOCAL_STORAGE_KEY = "tripsplit_local_trips_v1";
const BROADCAST_CHANNEL = "tripsplit_sync_channel";

let supabaseClient: SupabaseClient | null = null;
let firestoreDb: Firestore | null = null;

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

function isFirebaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  );
}

export function getActiveClientMode(): StorageMode {
  if (isSupabaseConfigured()) return "supabase";
  if (isFirebaseConfigured()) return "firebase";
  return "server-file";
}

function getSupabase(): SupabaseClient {
  if (!supabaseClient) {
    supabaseClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }
  return supabaseClient;
}

function getFirebaseDb(): Firestore {
  if (!firestoreDb) {
    let app: FirebaseApp;
    if (getApps().length > 0) {
      app = getApps()[0];
    } else {
      app = initializeApp({
        apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
        authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
        storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
        appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
      });
    }
    firestoreDb = getFirestore(app);
  }
  return firestoreDb;
}

// --- Local Fallback Helpers (for static-export mode without cloud keys) -----
function readLocalTrips(): Record<string, Trip> {
  if (typeof window === "undefined") {
    return { [DEMO_TRIP_ID]: createRajasthanDemoTrip() };
  }
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, Trip>) : {};
    if (!parsed[DEMO_TRIP_ID]) {
      parsed[DEMO_TRIP_ID] = createRajasthanDemoTrip();
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    return { [DEMO_TRIP_ID]: createRajasthanDemoTrip() };
  }
}

function writeLocalTrip(trip: Trip): void {
  if (typeof window === "undefined") return;
  const all = readLocalTrips();
  all[trip.id] = trip;
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(all));
  try {
    const bc = new BroadcastChannel(BROADCAST_CHANNEL);
    bc.postMessage({ type: "TRIP_UPDATED", trip });
    bc.close();
  } catch {
    // BroadcastChannel unavailable
  }
}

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

async function buildLocalTrip(input: CreateTripInput): Promise<Trip> {
  const now = new Date().toISOString();
  const id = `trip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let joinCode = "";
  for (let i = 0; i < 6; i++) {
    joinCode += chars[Math.floor(Math.random() * chars.length)];
  }
  const stopNames = [
    input.origin.trim(),
    ...(input.intermediateStops ?? []).map((s) => s.trim()).filter(Boolean),
    input.destination.trim(),
  ];
  const stops: RouteStop[] = await Promise.all(
    stopNames.map(async (name, idx) => {
      const guide = lookupCityGuide(name);
      const geo = guide ? null : await geocodeStopClient(name);
      return {
        id: `stop_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        name: guide ? guide.name : name,
        regionalName: guide?.regionalName ?? geo?.regionalName,
        order: idx,
        arrivalAt: `${input.startDate}T09:00`,
        departureAt: `${input.endDate}T18:00`,
        durationLabel:
          idx === 0 ? "Origin" : idx === stopNames.length - 1 ? "Destination" : "1 day",
        notes: "",
        lat: guide?.lat ?? geo?.lat,
        lng: guide?.lng ?? geo?.lng,
      };
    })
  );
  return {
    id,
    name: input.name.trim(),
    description: input.description?.trim() || "",
    origin: input.origin.trim(),
    destination: input.destination.trim(),
    startDate: input.startDate,
    endDate: input.endDate,
    currency: input.currency,
    joinCode,
    status: "active",
    closedAt: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
    members: [
      {
        id: `mem_${Date.now().toString(36)}_admin`,
        name: input.creatorName.trim() || "Trip Admin",
        email: input.creatorEmail?.trim() || undefined,
        avatarColor: "#2563eb",
        role: "admin",
        status: "active",
        joinedAt: `${input.startDate}T08:00`,
        leftAt: null,
      },
    ],
    stops,
    legs: reconcileLegs(stops, [], "car"),
    expenses: [],
    settlementPayments: [],
    announcements: [],
    polls: [],
    reviews: [],
    activity: [
      {
        id: `act_${Date.now().toString(36)}`,
        actorName: input.creatorName.trim() || "Trip Admin",
        action: `created "${input.name.trim()}" (${stopNames.join(" → ")})`,
        timestamp: now,
        kind: "trip",
      },
    ],
  };
}

// --- Unified Client API -----------------------------------------------------

export async function listTrips(): Promise<{ trips: Trip[]; mode: StorageMode }> {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("tripsplit_trips")
      .select("data")
      .order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    let trips = (data ?? []).map((r: { data: Trip }) => r.data);
    if (!trips.some((t) => t.id === DEMO_TRIP_ID)) {
      const demo = createRajasthanDemoTrip();
      await sb.from("tripsplit_trips").upsert({
        id: demo.id,
        join_code: demo.joinCode,
        data: demo,
        version: demo.version,
        updated_at: demo.updatedAt,
      });
      trips = [demo, ...trips];
    }
    return { trips, mode: "supabase" };
  }

  if (isFirebaseConfigured()) {
    const db = getFirebaseDb();
    const snap = await getDocs(collection(db, "tripsplit_trips"));
    let trips = snap.docs.map((d) => d.data() as Trip);
    if (!trips.some((t) => t.id === DEMO_TRIP_ID)) {
      const demo = createRajasthanDemoTrip();
      await setDoc(doc(db, "tripsplit_trips", demo.id), demo);
      trips = [demo, ...trips];
    }
    trips.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return { trips, mode: "firebase" };
  }

  try {
    const res = await fetch("/api/trips", { cache: "no-store" });
    if (!res.ok) throw new Error("API unavailable");
    const json = (await res.json()) as { trips: Trip[]; mode: StorageMode };
    return json;
  } catch {
    const local = Object.values(readLocalTrips()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
    return { trips: local, mode: "local-demo" };
  }
}

export async function getTrip(
  id: string
): Promise<{ trip: Trip | null; mode: StorageMode }> {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("tripsplit_trips")
      .select("data")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data && id === DEMO_TRIP_ID) {
      const demo = createRajasthanDemoTrip();
      await sb.from("tripsplit_trips").upsert({
        id: demo.id,
        join_code: demo.joinCode,
        data: demo,
        version: demo.version,
        updated_at: demo.updatedAt,
      });
      return { trip: demo, mode: "supabase" };
    }
    return { trip: (data?.data as Trip) ?? null, mode: "supabase" };
  }

  if (isFirebaseConfigured()) {
    const db = getFirebaseDb();
    const snap = await getDoc(doc(db, "tripsplit_trips", id));
    if (!snap.exists() && id === DEMO_TRIP_ID) {
      const demo = createRajasthanDemoTrip();
      await setDoc(doc(db, "tripsplit_trips", demo.id), demo);
      return { trip: demo, mode: "firebase" };
    }
    return { trip: snap.exists() ? (snap.data() as Trip) : null, mode: "firebase" };
  }

  try {
    const res = await fetch(`/api/trips/${encodeURIComponent(id)}`, {
      cache: "no-store",
    });
    if (res.status === 404) return { trip: null, mode: "server-file" };
    if (!res.ok) throw new Error("API unavailable");
    const json = (await res.json()) as { trip: Trip; mode: StorageMode };
    return json;
  } catch {
    const all = readLocalTrips();
    return { trip: all[id] ?? null, mode: "local-demo" };
  }
}

export async function findTripByJoinCode(code: string): Promise<Trip | null> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;

  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data } = await sb
      .from("tripsplit_trips")
      .select("data")
      .ilike("join_code", normalized)
      .maybeSingle();
    return (data?.data as Trip) ?? null;
  }

  if (isFirebaseConfigured()) {
    const db = getFirebaseDb();
    const q = query(
      collection(db, "tripsplit_trips"),
      where("joinCode", "==", normalized)
    );
    const snap = await getDocs(q);
    return snap.empty ? null : (snap.docs[0].data() as Trip);
  }

  try {
    const res = await fetch(
      `/api/trips?code=${encodeURIComponent(normalized)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { trip: Trip | null };
    return json.trip ?? null;
  } catch {
    const all = readLocalTrips();
    return (
      Object.values(all).find((t) => t.joinCode.toUpperCase() === normalized) ??
      null
    );
  }
}

export async function createTrip(input: CreateTripInput): Promise<Trip> {
  if (isSupabaseConfigured()) {
    const trip = await buildLocalTrip(input);
    const sb = getSupabase();
    const { error } = await sb.from("tripsplit_trips").insert({
      id: trip.id,
      join_code: trip.joinCode,
      data: trip,
      version: trip.version,
      updated_at: trip.updatedAt,
    });
    if (error) throw new Error(error.message);
    return trip;
  }

  if (isFirebaseConfigured()) {
    const trip = await buildLocalTrip(input);
    const db = getFirebaseDb();
    await setDoc(doc(db, "tripsplit_trips", trip.id), trip);
    return trip;
  }

  try {
    const res = await fetch("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Failed to create trip");
    return json.trip as Trip;
  } catch (err) {
    if (err instanceof TypeError) {
      const trip = await buildLocalTrip(input);
      writeLocalTrip(trip);
      return trip;
    }
    throw err;
  }
}

export async function dispatchTripAction(
  tripId: string,
  action: TripAction
): Promise<Trip> {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    // Optimistic concurrency retry loop (Edge Case 7: two people editing simultaneously)
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, error } = await sb
        .from("tripsplit_trips")
        .select("data, version")
        .eq("id", tripId)
        .single();
      if (error || !data) throw new Error(error?.message || "Trip not found");
      const current = data.data as Trip;
      const updated = applyTripAction(current, action);
      const { data: saved, error: updErr } = await sb
        .from("tripsplit_trips")
        .update({
          data: updated,
          version: updated.version,
          updated_at: updated.updatedAt,
        })
        .eq("id", tripId)
        .eq("version", data.version)
        .select("data")
        .maybeSingle();
      if (!updErr && saved) {
        return saved.data as Trip;
      }
    }
    throw new Error("Concurrent edit conflict — please refresh and try again.");
  }

  if (isFirebaseConfigured()) {
    const db = getFirebaseDb();
    const ref = doc(db, "tripsplit_trips", tripId);
    return runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error("Trip not found");
      const current = snap.data() as Trip;
      const updated = applyTripAction(current, action);
      tx.set(ref, updated);
      return updated;
    });
  }

  try {
    const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Update failed");
    return json.trip as Trip;
  } catch (err) {
    if (err instanceof TypeError) {
      const all = readLocalTrips();
      const current = all[tripId];
      if (!current) throw new Error("Trip not found");
      const updated = applyTripAction(current, action);
      writeLocalTrip(updated);
      return updated;
    }
    throw err;
  }
}

export async function resetDemoTrip(): Promise<Trip> {
  const fresh = createRajasthanDemoTrip();
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    await sb.from("tripsplit_trips").upsert({
      id: fresh.id,
      join_code: fresh.joinCode,
      data: fresh,
      version: fresh.version,
      updated_at: fresh.updatedAt,
    });
    return fresh;
  }
  if (isFirebaseConfigured()) {
    const db = getFirebaseDb();
    await setDoc(doc(db, "tripsplit_trips", fresh.id), fresh);
    return fresh;
  }
  try {
    const res = await fetch(`/api/trips/${DEMO_TRIP_ID}/reset`, {
      method: "POST",
    });
    if (!res.ok) throw new Error("Reset failed");
    const json = await res.json();
    return json.trip as Trip;
  } catch {
    writeLocalTrip(fresh);
    return fresh;
  }
}

/**
 * Subscribe to real-time updates for a trip across ALL supported backends:
 * - Supabase Realtime Postgres Changes
 * - Firebase Firestore onSnapshot
 * - Next.js Server-Sent Events (/api/trips/[id]/events) + BroadcastChannel
 */
export function subscribeToTrip(
  tripId: string,
  onUpdate: (trip: Trip) => void
): () => void {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const channel = sb
      .channel(`tripsplit:${tripId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "tripsplit_trips",
          filter: `id=eq.${tripId}`,
        },
        (payload) => {
          const next = (payload.new as { data?: Trip })?.data;
          if (next) onUpdate(next);
        }
      )
      .subscribe();
    return () => {
      sb.removeChannel(channel);
    };
  }

  if (isFirebaseConfigured()) {
    const db = getFirebaseDb();
    return onSnapshot(doc(db, "tripsplit_trips", tripId), (snap) => {
      if (snap.exists()) onUpdate(snap.data() as Trip);
    });
  }

  const cleanups: Array<() => void> = [];

  // Server-Sent Events stream for real-time cross-browser sync
  if (typeof window !== "undefined" && typeof EventSource !== "undefined") {
    const es = new EventSource(`/api/trips/${encodeURIComponent(tripId)}/events`);
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as { trip?: Trip };
        if (parsed.trip) onUpdate(parsed.trip);
      } catch {
        // ignore heartbeat comments
      }
    };
    cleanups.push(() => es.close());
  }

  // BroadcastChannel for instant multi-tab sync in static local mode
  if (typeof window !== "undefined" && typeof BroadcastChannel !== "undefined") {
    try {
      const bc = new BroadcastChannel(BROADCAST_CHANNEL);
      bc.onmessage = (ev) => {
        if (ev.data?.type === "TRIP_UPDATED" && ev.data.trip?.id === tripId) {
          onUpdate(ev.data.trip as Trip);
        }
      };
      cleanups.push(() => bc.close());
    } catch {
      // ignore
    }
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}
