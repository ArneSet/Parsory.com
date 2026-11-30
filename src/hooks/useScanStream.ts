"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ScanResult, ScanStatus, ScanStreamEvent } from "@/types/scan";

interface UseScanStreamOptions {
  scanId: string | null;
  initialScan?: ScanResult | null;
  onComplete?: (scan: ScanResult) => void;
}

const TERMINAL_STATUSES = new Set<ScanStatus>(["completed", "failed"]);

export function useScanStream({
  scanId,
  initialScan = null,
  onComplete,
}: UseScanStreamOptions) {
  const [scan, setScan] = useState<ScanResult | null>(initialScan);
  const [streamEvent, setStreamEvent] = useState<ScanStreamEvent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(!initialScan && Boolean(scanId));
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const fetchSnapshot = useCallback(
    async (id: string): Promise<ScanResult | null> => {
      try {
        const res = await fetch(`/api/scan/${id}`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || "Unable to fetch scan.");
        }
        const data = (await res.json()) as { scan: ScanResult };
        setScan(data.scan);
        setError(null);
        setIsLoading(false);
        return data.scan;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load scan.");
        setIsLoading(false);
        return null;
      }
    },
    [],
  );

  useEffect(() => {
    if (!scanId) return;

    let cancelled = false;
    let eventSource: EventSource | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    const stopAll = () => {
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    const startPolling = () => {
      if (pollTimer || cancelled) return;
      pollTimer = setInterval(() => {
        void fetchSnapshot(scanId).then((latest) => {
          if (cancelled || !latest) return;
          if (TERMINAL_STATUSES.has(latest.status)) {
            stopAll();
            if (latest.status === "completed") {
              onCompleteRef.current?.(latest);
            }
          }
        });
      }, 1500);
    };

    const bootstrap = async () => {
      const current =
        initialScan && initialScan.id === scanId
          ? initialScan
          : await fetchSnapshot(scanId);
      if (cancelled || !current) return;

      if (TERMINAL_STATUSES.has(current.status)) {
        if (current.status === "completed") {
          onCompleteRef.current?.(current);
        }
        return;
      }

      // Connect SSE stream with automatic polling fallback
      if (typeof EventSource !== "undefined") {
        eventSource = new EventSource(`/api/scan/${scanId}/stream`);
        eventSource.addEventListener("stage", (ev) => {
          if (cancelled) return;
          try {
            const payload = JSON.parse(
              (ev as MessageEvent<string>).data,
            ) as ScanStreamEvent;
            setStreamEvent(payload);
            setScan((prev) =>
              prev ? { ...prev, status: payload.status } : prev,
            );
            if (TERMINAL_STATUSES.has(payload.status)) {
              stopAll();
              void fetchSnapshot(scanId).then((finalScan) => {
                if (!cancelled && finalScan && finalScan.status === "completed") {
                  onCompleteRef.current?.(finalScan);
                }
              });
            }
          } catch {
            // ignore malformed event
          }
        });

        eventSource.onerror = () => {
          if (eventSource) {
            eventSource.close();
            eventSource = null;
          }
          startPolling();
        };
      }

      // Lightweight safety polling alongside SSE so proxy buffering never stalls UI
      startPolling();
    };

    void bootstrap();

    return () => {
      cancelled = true;
      stopAll();
    };
  }, [scanId, initialScan, fetchSnapshot]);

  const currentStatus: ScanStatus =
    streamEvent?.status ?? scan?.status ?? "queued";

  const isLive = Boolean(scanId) && !TERMINAL_STATUSES.has(currentStatus);

  return {
    scan,
    streamEvent,
    currentStatus,
    isLive,
    isLoading,
    error,
    refresh: () => (scanId ? fetchSnapshot(scanId) : Promise.resolve(null)),
  };
}
