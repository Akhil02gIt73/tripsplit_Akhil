import { NextRequest, NextResponse } from "next/server";
import {
  getServerStorageMode,
  getTripByIdServer,
  mutateTripServer,
} from "@/lib/serverStore";
import type { TripAction } from "@/lib/mutations";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const trip = await getTripByIdServer(id);
    if (!trip) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }
    return NextResponse.json({ trip, mode: getServerStorageMode() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch trip";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  let body: { action?: TripAction };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  try {
    const { id } = await context.params;
    if (!body?.action?.type) {
      return NextResponse.json(
        { error: "Missing trip mutation action." },
        { status: 400 }
      );
    }
    const trip = await mutateTripServer(id, body.action);
    return NextResponse.json({ trip, mode: getServerStorageMode() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update trip";
    const status = message.includes("not found") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
