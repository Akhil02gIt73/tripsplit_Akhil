import { NextRequest, NextResponse } from "next/server";
import {
  createTripServer,
  getServerStorageMode,
  getTripByJoinCodeServer,
  listTripsServer,
} from "@/lib/serverStore";
import type { CurrencyCode } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get("code");
    if (code) {
      const trip = await getTripByJoinCodeServer(code);
      return NextResponse.json({ trip, mode: getServerStorageMode() });
    }
    const trips = await listTripsServer();
    return NextResponse.json({ trips, mode: getServerStorageMode() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load trips";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  let body: {
    name?: string;
    description?: string;
    origin?: string;
    destination?: string;
    intermediateStops?: string[];
    startDate?: string;
    endDate?: string;
    currency?: CurrencyCode;
    creatorName?: string;
    creatorEmail?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  try {
    if (!body?.name?.trim() || !body?.origin?.trim() || !body?.destination?.trim()) {
      return NextResponse.json(
        { error: "Trip name, origin, and destination are required." },
        { status: 400 }
      );
    }

    const trip = await createTripServer({
      name: body.name,
      description: body.description,
      origin: body.origin,
      destination: body.destination,
      intermediateStops: body.intermediateStops ?? [],
      startDate: body.startDate || new Date().toISOString().slice(0, 10),
      endDate: body.endDate || new Date().toISOString().slice(0, 10),
      currency: body.currency || "INR",
      creatorName: body.creatorName || "Trip Admin",
      creatorEmail: body.creatorEmail,
    });

    return NextResponse.json(
      { trip, mode: getServerStorageMode() },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create trip";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
