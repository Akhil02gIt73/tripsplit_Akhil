import fs from "fs/promises";
import path from "path";
import { Pool } from "pg";
import { createRajasthanDemoTrip, DEMO_TRIP_ID } from "./demoData";
import { applyTripAction, type TripAction } from "./mutations";
import { publishTripUpdate } from "./realtimeBus";
import { reconcileLegs } from "./route";
import { lookupCityGuide } from "./travelGuide";
import { queryNominatim } from "./geocoding";
import type { CurrencyCode, RouteStop, StorageMode, Trip } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "tripsplit-db.json");

interface FileDbShape {
  trips: Record<string, Trip>;
}

let pgPool: Pool | null = null;
let pgInitialized = false;
let fileLock: Promise<void> = Promise.resolve();

function hasPostgres(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getServerStorageMode(): StorageMode {
  return hasPostgres() ? "postgres" : "server-file";
}

function getPool(): Pool {
  if (!pgPool) {
    pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl:
        process.env.DATABASE_URL?.includes("localhost") ||
        process.env.DATABASE_URL?.includes("127.0.0.1")
          ? false
          : { rejectUnauthorized: false },
    });
  }
  return pgPool;
}

async function ensurePgSchema(): Promise<void> {
  if (pgInitialized) return;
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tripsplit_trips (
      id TEXT PRIMARY KEY,
      join_code TEXT UNIQUE NOT NULL,
      data JSONB NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  // Seed demo trip if absent
  const demo = createRajasthanDemoTrip();
  await pool.query(
    `INSERT INTO tripsplit_trips (id, join_code, data, version, updated_at)
     VALUES ($1, $2, $3::jsonb, $4, NOW())
     ON CONFLICT (id) DO NOTHING`,
    [demo.id, demo.joinCode, JSON.stringify(demo), demo.version]
  );
  pgInitialized = true;
}

/**
 * Serialized queue mutex for local file DB so two simultaneous requests
 * never race or corrupt the JSON file (Edge Case 7).
 */
async function withFileLock<T>(fn: () => Promise<T>): Promise<T> {
  const prev = fileLock;
  let release!: () => void;
  fileLock = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

async function readFileDb(): Promise<FileDbShape> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw) as FileDbShape;
    if (!parsed.trips || typeof parsed.trips !== "object") {
      throw new Error("Invalid DB shape");
    }
    if (!parsed.trips[DEMO_TRIP_ID]) {
      parsed.trips[DEMO_TRIP_ID] = createRajasthanDemoTrip();
      await writeFileDb(parsed);
    }
    return parsed;
  } catch {
    const seeded: FileDbShape = {
      trips: { [DEMO_TRIP_ID]: createRajasthanDemoTrip() },
    };
    await writeFileDb(seeded);
    return seeded;
  }
}

async function writeFileDb(db: FileDbShape): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpFile = `${DATA_FILE}.${Date.now()}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(db, null, 2), "utf-8");
    await fs.rename(tmpFile, DATA_FILE);
  } catch {
    // Graceful fallback for read-only serverless filesystems (e.g., Vercel without DB env vars)
    const globalMem = globalThis as unknown as { __tripsplitMemDb?: FileDbShape };
    globalMem.__tripsplitMemDb = db;
  }
}

async function readDbSafe(): Promise<FileDbShape> {
  const globalMem = globalThis as unknown as { __tripsplitMemDb?: FileDbShape };
  if (globalMem.__tripsplitMemDb) return globalMem.__tripsplitMemDb;
  return readFileDb();
}

export async function listTripsServer(): Promise<Trip[]> {
  if (hasPostgres()) {
    await ensurePgSchema();
    const res = await getPool().query(
      "SELECT data FROM tripsplit_trips ORDER BY updated_at DESC"
    );
    return res.rows.map((r) => r.data as Trip);
  }
  return withFileLock(async () => {
    const db = await readDbSafe();
    return Object.values(db.trips).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
  });
}

export async function getTripByIdServer(id: string): Promise<Trip | null> {
  if (hasPostgres()) {
    await ensurePgSchema();
    const res = await getPool().query(
      "SELECT data FROM tripsplit_trips WHERE id = $1",
      [id]
    );
    return (res.rows[0]?.data as Trip) ?? null;
  }
  return withFileLock(async () => {
    const db = await readDbSafe();
    return db.trips[id] ?? null;
  });
}

export async function getTripByJoinCodeServer(code: string): Promise<Trip | null> {
  const normalized = code.trim().toUpperCase();
  if (hasPostgres()) {
    await ensurePgSchema();
    const res = await getPool().query(
      "SELECT data FROM tripsplit_trips WHERE UPPER(join_code) = $1",
      [normalized]
    );
    return (res.rows[0]?.data as Trip) ?? null;
  }
  return withFileLock(async () => {
    const db = await readDbSafe();
    return (
      Object.values(db.trips).find(
        (t) => t.joinCode.toUpperCase() === normalized
      ) ?? null
    );
  });
}

function generateJoinCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export async function createTripServer(input: {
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
}): Promise<Trip> {
  const now = new Date().toISOString();
  const id = `trip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const adminId = `mem_${Date.now().toString(36)}_admin`;

  const stopNames = [
    input.origin.trim(),
    ...(input.intermediateStops ?? []).map((s) => s.trim()).filter(Boolean),
    input.destination.trim(),
  ];

  const stops: RouteStop[] = await Promise.all(
    stopNames.map(async (name, idx) => {
      const guide = lookupCityGuide(name);
      const geo = guide ? null : await queryNominatim(name);
      return {
        id: `stop_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        name: guide ? guide.name : name,
        regionalName: guide?.regionalName ?? geo?.regionalName,
        order: idx,
        arrivalAt: idx === 0 ? `${input.startDate}T08:00` : `${input.startDate}T12:00`,
        departureAt:
          idx === stopNames.length - 1
            ? `${input.endDate}T18:00`
            : `${input.startDate}T14:00`,
        durationLabel:
          idx === 0
            ? "Origin"
            : idx === stopNames.length - 1
              ? "Destination"
              : "1 day",
        notes: "",
        lat: guide?.lat ?? geo?.lat,
        lng: guide?.lng ?? geo?.lng,
      };
    })
  );

  const legs = reconcileLegs(stops, [], "car");

  const trip: Trip = {
    id,
    name: input.name.trim(),
    description: input.description?.trim() || "",
    origin: input.origin.trim(),
    destination: input.destination.trim(),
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
    legs,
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

  if (hasPostgres()) {
    await ensurePgSchema();
    await getPool().query(
      `INSERT INTO tripsplit_trips (id, join_code, data, version, updated_at)
       VALUES ($1, $2, $3::jsonb, $4, NOW())`,
      [trip.id, trip.joinCode, JSON.stringify(trip), trip.version]
    );
    return trip;
  }

  return withFileLock(async () => {
    const db = await readDbSafe();
    db.trips[trip.id] = trip;
    await writeFileDb(db);
    return trip;
  });
}

export async function mutateTripServer(
  tripId: string,
  action: TripAction
): Promise<Trip> {
  if (hasPostgres()) {
    await ensurePgSchema();
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      const res = await client.query(
        "SELECT data FROM tripsplit_trips WHERE id = $1 FOR UPDATE",
        [tripId]
      );
      if (res.rows.length === 0) {
        throw new Error("Trip not found.");
      }
      const current = res.rows[0].data as Trip;
      const updated = applyTripAction(current, action);
      await client.query(
        "UPDATE tripsplit_trips SET data = $2::jsonb, version = $3, updated_at = NOW() WHERE id = $1",
        [tripId, JSON.stringify(updated), updated.version]
      );
      await client.query("COMMIT");
      publishTripUpdate(updated);
      return updated;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  return withFileLock(async () => {
    const db = await readDbSafe();
    const current = db.trips[tripId];
    if (!current) {
      throw new Error("Trip not found.");
    }
    const updated = applyTripAction(current, action);
    db.trips[tripId] = updated;
    await writeFileDb(db);
    publishTripUpdate(updated);
    return updated;
  });
}

export async function resetDemoTripServer(): Promise<Trip> {
  const fresh = createRajasthanDemoTrip();
  if (hasPostgres()) {
    await ensurePgSchema();
    await getPool().query(
      `INSERT INTO tripsplit_trips (id, join_code, data, version, updated_at)
       VALUES ($1, $2, $3::jsonb, $4, NOW())
       ON CONFLICT (id) DO UPDATE SET data = $3::jsonb, version = $4, updated_at = NOW()`,
      [fresh.id, fresh.joinCode, JSON.stringify(fresh), fresh.version]
    );
    publishTripUpdate(fresh);
    return fresh;
  }

  return withFileLock(async () => {
    const db = await readDbSafe();
    db.trips[fresh.id] = fresh;
    await writeFileDb(db);
    publishTripUpdate(fresh);
    return fresh;
  });
}
