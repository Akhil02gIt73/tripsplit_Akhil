import { NextRequest } from "next/server";
import { subscribeTripUpdates } from "@/lib/realtimeBus";

export const dynamic = "force-dynamic";

/**
 * Server-Sent Events (SSE) stream for live multi-user sync on self-hosted/Node deployments.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // Stream already closed
        }
      };

      send(`: connected to trip ${id}\n\n`);

      const unsubscribe = subscribeTripUpdates(id, (trip) => {
        send(`data: ${JSON.stringify({ trip })}\n\n`);
      });

      const heartbeat = setInterval(() => {
        send(`: ping ${Date.now()}\n\n`);
      }, 25000);

      req.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
