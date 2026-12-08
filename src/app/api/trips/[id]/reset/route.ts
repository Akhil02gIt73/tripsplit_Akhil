import { NextResponse } from "next/server";
import { getServerStorageMode, resetDemoTripServer } from "@/lib/serverStore";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const trip = await resetDemoTripServer();
    return NextResponse.json({ trip, mode: getServerStorageMode() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to reset demo";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
