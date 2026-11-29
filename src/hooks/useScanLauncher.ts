"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import type { FilterMode, ScanResult } from "@/types/scan";
import { useScanStream } from "./useScanStream";

export function useScanLauncher(initialFilterMode: FilterMode = "full") {
  const router = useRouter();
  const [url, setUrl] = useState("");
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

  const launchScan = useCallback(
    async (overrides?: {
      url?: string;
      filterMode?: FilterMode;
      forceRescan?: boolean;
    }) => {
      const targetUrl = (overrides?.url ?? url).trim();
      const targetFilter = overrides?.filterMode ?? filterMode;

      if (!targetUrl) {
        setSubmitError("Enter a website URL to scan (e.g. https://example.com).");
        return null;
      }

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
            forceRescan: overrides?.forceRescan ?? false,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          scanId?: string;
          cached?: boolean;
          scan?: ScanResult;
          error?: string;
        };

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
    [url, filterMode, router],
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
