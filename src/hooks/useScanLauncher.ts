"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAccessGate } from "@/hooks/useAccessGate";
import type { FilterMode, ScanResult } from "@/types/scan";
import { useScanStream } from "./useScanStream";

export function useScanLauncher(initialFilterMode: FilterMode = "full", initialUrl = "") {
  const router = useRouter();
  const { isLocked, openAccessGateModal, markLocked } = useAccessGate();
  const [url, setUrl] = useState(initialUrl);
  const [filterMode, setFilterMode] = useState<FilterMode>(initialFilterMode);
  const [activeScanId, setActiveScanId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleComplete = useCallback(
    (completedScan: ScanResult) => {
      router.push(`/scan/${completedScan.id}`);
    },
    [router],
  );

  const stream = useScanStream({
    scanId: activeScanId,
    onComplete: handleComplete,
  });

  const retryScanRef = useRef<
    ((targetUrl: string, targetFilter: FilterMode, forceRescan: boolean) => Promise<string | null>) | null
  >(null);

  const executeScanRequest = useCallback(
    async (
      targetUrl: string,
      targetFilter: FilterMode,
      forceRescan: boolean,
    ): Promise<string | null> => {
      setSubmitError(null);
      setIsSubmitting(true);

      try {
        const res = await fetch("/api/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            url: targetUrl,
            filterMode: targetFilter,
            forceRescan,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          scanId?: string;
          cached?: boolean;
          scan?: ScanResult;
          error?: string;
          code?: string;
        };

        if (res.status === 401 && data.code === "PRIVATE_PREVIEW_LOCKED") {
          setIsSubmitting(false);
          markLocked();
          openAccessGateModal({
            reason:
              "Private Preview — verify your whitelisted email to run live scans.",
            onUnlocked: () => {
              void retryScanRef.current?.(targetUrl, targetFilter, forceRescan);
            },
          });
          return null;
        }

        if (!res.ok || !data.scanId) {
          setSubmitError(data.error || "Unable to launch website scan.");
          setIsSubmitting(false);
          return null;
        }

        if (data.cached && data.scan?.status === "completed") {
          setIsSubmitting(false);
          router.push(`/scan/${data.scanId}`);
          return data.scanId;
        }

        setActiveScanId(data.scanId);
        setIsSubmitting(false);
        return data.scanId;
      } catch {
        setSubmitError("Network error while starting scan. Please try again.");
        setIsSubmitting(false);
        return null;
      }
    },
    [markLocked, openAccessGateModal, router],
  );

  const launchScan = useCallback(
    async (overrides?: {
      url?: string;
      filterMode?: FilterMode;
      forceRescan?: boolean;
    }) => {
      retryScanRef.current = executeScanRequest;
      const targetUrl = (overrides?.url ?? url).trim();
      const targetFilter = overrides?.filterMode ?? filterMode;
      const forceRescan = overrides?.forceRescan ?? false;

      if (isLocked) {
        setSubmitError(null);
        openAccessGateModal({
          reason:
            "Private Preview — verify your whitelisted email to run live scans.",
          onUnlocked: targetUrl
            ? () => {
                void executeScanRequest(targetUrl, targetFilter, forceRescan);
              }
            : undefined,
        });
        return null;
      }

      if (!targetUrl) {
        setSubmitError("Enter a website URL to scan (e.g. https://example.com).");
        return null;
      }

      return executeScanRequest(targetUrl, targetFilter, forceRescan);
    },
    [url, filterMode, isLocked, openAccessGateModal, executeScanRequest],
  );

  const reset = useCallback(() => {
    setActiveScanId(null);
    setSubmitError(null);
    setIsSubmitting(false);
  }, []);

  const isScanning = isSubmitting || stream.isLive;
  const error =
    submitError ??
    (stream.scan?.status === "failed"
      ? stream.scan.errorMessage || "Scan failed."
      : stream.error);

  return {
    url,
    setUrl,
    filterMode,
    setFilterMode,
    activeScanId,
    isSubmitting,
    isScanning,
    currentStatus: activeScanId ? stream.currentStatus : null,
    streamEvent: stream.streamEvent,
    error,
    launchScan,
    reset,
  };
}
