import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { scans } from "@/db/schema";
import {
  authenticateApiKey,
  getAnonToken,
  getCurrentUser,
} from "@/lib/auth/session";
import { createRedisSubscriber, scanEventChannel } from "@/lib/redis";
import type { PipelineStage, ScanStatus, ScanStreamEvent } from "@/types/scan";

export const dynamic = "force-dynamic";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function statusToProgress(status: ScanStatus): number {
  switch (status) {
    case "queued":
      return 8;
    case "parse":
      return 25;
    case "perceive":
      return 55;
    case "analyze":
      return 80;
    case "signalize":
      return 95;
    case "completed":
    case "failed":
      return 100;
  }
}

function statusToStage(status: ScanStatus): PipelineStage | undefined {
  if (
    status === "parse" ||
    status === "perceive" ||
    status === "analyze" ||
    status === "signalize"
  ) {
    return status;
  }
  return undefined;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return new Response(JSON.stringify({ error: "Invalid scan ID." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const db = getDb();
  const rows = await db.select().from(scans).where(eq(scans.id, id)).limit(1);
  const initial = rows[0];

  if (!initial) {
    return new Response(JSON.stringify({ error: "Scan not found." }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!initial.isPublic) {
    const [user, anonToken, apiAuth] = await Promise.all([
      getCurrentUser(),
      getAnonToken(),
      authenticateApiKey(request),
    ]);
    const isOwner =
      (user && initial.userId === user.id) ||
      (apiAuth && initial.userId === apiAuth.user.id) ||
      (anonToken && initial.anonToken === anonToken);
    if (!isOwner) {
      return new Response(JSON.stringify({ error: "Scan not found." }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const safeEnqueue = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      const sendEvent = (event: ScanStreamEvent) => {
        safeEnqueue(`event: stage\ndata: ${JSON.stringify(event)}\n\n`);
      };

      // Emit immediate snapshot from PostgreSQL
      const initialEvent: ScanStreamEvent = {
        scanId: initial.id,
        status: initial.status,
        stage: statusToStage(initial.status),
        progress: statusToProgress(initial.status),
        message:
          initial.status === "completed"
            ? "Scan complete."
            : initial.status === "failed"
              ? initial.errorMessage || "Scan failed."
              : `Pipeline stage: ${initial.status}`,
        errorMessage: initial.errorMessage,
        timestamp: new Date().toISOString(),
      };
      sendEvent(initialEvent);

      if (initial.status === "completed" || initial.status === "failed") {
        closed = true;
        controller.close();
        return;
      }

      const subscriber = createRedisSubscriber();
      const channel = scanEventChannel(initial.id);

      const cleanup = async () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        clearTimeout(hardTimeout);
        try {
          await subscriber.unsubscribe(channel);
          subscriber.disconnect();
        } catch {
          // ignore
        }
        try {
          controller.close();
        } catch {
          // ignore
        }
      };

      const heartbeat = setInterval(() => {
        safeEnqueue(`: keepalive ${Date.now()}\n\n`);
      }, 12_000);

      // Guard against runaway streams (60s max)
      const hardTimeout = setTimeout(() => {
        void cleanup();
      }, 60_000);

      request.signal.addEventListener("abort", () => {
        void cleanup();
      });

      subscriber.on("message", (_ch, rawMessage) => {
        try {
          const parsed = JSON.parse(rawMessage) as ScanStreamEvent;
          sendEvent(parsed);
          if (parsed.status === "completed" || parsed.status === "failed") {
            void cleanup();
          }
        } catch {
          // ignore malformed pub/sub payload
        }
      });

      try {
        await subscriber.subscribe(channel);
      } catch {
        await cleanup();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
