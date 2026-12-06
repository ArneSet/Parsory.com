import crypto from "node:crypto";
import { Worker, type Job } from "bullmq";
import { and, eq } from "drizzle-orm";
import { chromium, type Browser } from "playwright";
import { closeDb, getDb } from "@/db";
import { projects, scans } from "@/db/schema";
import { env } from "@/lib/env";
import {
  getBullConnection,
  SCAN_QUEUE_NAME,
  type ScanJobData,
} from "@/lib/queue";
import {
  publishScanEvent,
  setCachedScanId,
  writeWorkerHeartbeat,
} from "@/lib/redis";
import { executeFullScan } from "@/lib/scanner/engine";
import { SsrfBlockedError } from "@/lib/security/ssrf-guard";
import type { PipelineStage } from "@/types/scan";
import {
  runWeeklyRescanSweep,
  WEEKLY_SWEEP_INTERVAL_MS,
} from "@/worker/weekly-scheduler";

const workerId = `parsory-worker-${crypto.randomBytes(4).toString("hex")}`;

let browserInstance: Browser | null = null;

async function getBrowser(): Promise<Browser> {
  if (browserInstance && browserInstance.isConnected()) {
    return browserInstance;
  }
  browserInstance = await chromium.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--disable-extensions",
      "--disable-background-networking",
      "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
    ],
  });
  return browserInstance;
}

async function processScanJob(job: Job<ScanJobData>): Promise<void> {
  const { scanId, targetUrl, normalizedDomain, filterMode } = job.data;
  const db = getDb();

  console.log(`[worker] Starting scan ${scanId} for ${targetUrl}`);

  const emitStage = async (
    stage: PipelineStage,
    progress: number,
    message: string,
  ) => {
    await db
      .update(scans)
      .set({ status: stage })
      .where(eq(scans.id, scanId));

    await publishScanEvent({
      scanId,
      status: stage,
      stage,
      progress,
      message,
      timestamp: new Date().toISOString(),
    });
  };

  try {
    const browser = await getBrowser();
    const result = await executeFullScan({
      targetUrl,
      browser,
      onStage: emitStage,
    });

    const completedAt = new Date();

    const updatedRows = await db
      .update(scans)
      .set({
        targetUrl: result.finalUrl,
        status: "completed",
        agentReadabilityScore: result.agentReadabilityScore,
        metadataIntegrityScore: result.metadataIntegrityScore,
        nodeCount: result.nodeCount,
        durationMs: result.durationMs,
        checks: result.checks,
        metadataChecks: result.metadataChecks,
        domTree: result.domTree,
        entities: result.entities,
        contentSignals: result.contentSignals,
        machineOutputJson: result.machineOutputJson,
        generatedLlmsTxt: result.generatedLlmsTxt,
        completedAt,
      })
      .where(eq(scans.id, scanId))
      .returning({ userId: scans.userId, isPublic: scans.isPublic });

    // Update monitored project matching this domain strictly for the owning user
    const ownerUserId = updatedRows[0]?.userId;
    const isPublicScan = updatedRows[0]?.isPublic ?? true;
    if (ownerUserId) {
      await db
        .update(projects)
        .set({
          lastScanId: scanId,
          lastScore: result.agentReadabilityScore,
        })
        .where(
          and(
            eq(projects.domain, normalizedDomain),
            eq(projects.userId, ownerUserId),
          ),
        );
    }

    // Cache completed scan ID for 24h optional lookup ONLY for public scans
    if (isPublicScan) {
      const cacheKey = `${normalizedDomain}:${filterMode}:${Buffer.from(targetUrl).toString("base64url").slice(0, 64)}`;
      await setCachedScanId(cacheKey, scanId);
    }

    await publishScanEvent({
      scanId,
      status: "completed",
      stage: "signalize",
      progress: 100,
      message: `Scan completed (${result.agentReadabilityScore}/100 Agent Readability).`,
      timestamp: completedAt.toISOString(),
    });

    console.log(
      `[worker] Completed scan ${scanId} (${normalizedDomain}) — score=${result.agentReadabilityScore}/100 in ${result.durationMs}ms`,
    );
  } catch (err) {
    const message =
      err instanceof SsrfBlockedError
        ? `Security Shield Blocked Target: ${err.message}`
        : err instanceof Error
          ? err.message
          : "Scan execution failed unexpectedly.";

    console.error(`[worker] Scan ${scanId} failed:`, message);

    await db
      .update(scans)
      .set({
        status: "failed",
        errorMessage: message.slice(0, 500),
        completedAt: new Date(),
      })
      .where(eq(scans.id, scanId));

    await publishScanEvent({
      scanId,
      status: "failed",
      progress: 100,
      message,
      errorMessage: message,
      timestamp: new Date().toISOString(),
    });
  }
}

async function main() {
  console.log(
    `[worker] Booting ${workerId} (concurrency=${env.scanWorkerConcurrency}, arch=${process.arch})...`,
  );

  // Warm up Playwright Chromium on startup so the first scan is fast
  await getBrowser();
  console.log("[worker] Playwright Headless Chromium initialized.");

  await writeWorkerHeartbeat(workerId);
  const heartbeatInterval = setInterval(() => {
    void writeWorkerHeartbeat(workerId).catch((err) => {
      console.error("[worker] Heartbeat write failed:", err);
    });
  }, 15_000);

  const worker = new Worker<ScanJobData>(SCAN_QUEUE_NAME, processScanJob, {
    connection: getBullConnection(),
    concurrency: Math.max(1, env.scanWorkerConcurrency),
    lockDuration: 60_000,
  });

  worker.on("ready", () => {
    console.log(`[worker] Listening on BullMQ queue "${SCAN_QUEUE_NAME}".`);
  });

  worker.on("error", (err) => {
    console.error("[worker] BullMQ error:", err.message);
  });

  const triggerWeeklySweep = () => {
    void runWeeklyRescanSweep(workerId).catch((err) => {
      console.error("[scheduler] Weekly rescan sweep failed:", err);
    });
  };
  const weeklyBootTimer = setTimeout(triggerWeeklySweep, 30_000);
  const weeklyInterval = setInterval(triggerWeeklySweep, WEEKLY_SWEEP_INTERVAL_MS);

  const shutdown = async (signal: string) => {
    console.log(`[worker] Received ${signal}, shutting down gracefully...`);
    clearTimeout(weeklyBootTimer);
    clearInterval(weeklyInterval);
    clearInterval(heartbeatInterval);
    await worker.close();
    if (browserInstance) {
      await browserInstance.close().catch(() => undefined);
      browserInstance = null;
    }
    await closeDb();
    process.exit(0);
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

void main().catch((err) => {
  console.error("[worker] Fatal startup error:", err);
  process.exit(1);
});
