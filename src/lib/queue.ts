import { Queue, type ConnectionOptions } from "bullmq";
import { getRedisOptions } from "@/lib/redis";
import type { FilterMode } from "@/types/scan";

export const SCAN_QUEUE_NAME = "parsory-scans";

export interface ScanJobData {
  scanId: string;
  targetUrl: string;
  normalizedDomain: string;
  filterMode: FilterMode;
}

type GlobalQueue = typeof globalThis & {
  __parsoryScanQueue?: Queue<ScanJobData>;
};

const globalQueue = globalThis as GlobalQueue;

export function getBullConnection(): ConnectionOptions {
  const opts = getRedisOptions();
  return {
    host: opts.host,
    port: opts.port,
    password: opts.password,
    username: opts.username,
    maxRetriesPerRequest: null,
  };
}

export function getScanQueue(): Queue<ScanJobData> {
  if (!globalQueue.__parsoryScanQueue) {
    globalQueue.__parsoryScanQueue = new Queue<ScanJobData>(SCAN_QUEUE_NAME, {
      connection: getBullConnection(),
      defaultJobOptions: {
        attempts: 1,
        removeOnComplete: { age: 3600, count: 500 },
        removeOnFail: { age: 7200, count: 500 },
      },
    });
  }
  return globalQueue.__parsoryScanQueue;
}

export async function enqueueScanJob(data: ScanJobData): Promise<void> {
  const queue = getScanQueue();
  await queue.add("run-scan", data, {
    jobId: data.scanId,
  });
}
