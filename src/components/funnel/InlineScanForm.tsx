"use client";

import { AlertTriangle } from "lucide-react";
import { ScanLiveStatus } from "@/components/scanner/ScanLiveStatus";
import { ScanUrlForm } from "@/components/scanner/ScanUrlForm";
import { useScanLauncher } from "@/hooks/useScanLauncher";

/** Closing-band scanner: same launcher, console and live status as the hero. */
export function InlineScanForm() {
  const { url, setUrl, isScanning, currentStatus, streamEvent, error, launchScan } = useScanLauncher("full");
  const showStatus = isScanning || currentStatus === "completed";

  return (
    <div className="w-full">
      <ScanUrlForm
        inputId="final-cta-scan-url-input"
        url={url}
        onUrlChange={setUrl}
        onSubmit={() => void launchScan()}
        isScanning={isScanning}
        ariaLabel="Scan a website (closing section)"
      />
      {showStatus && (
        <ScanLiveStatus
          status={currentStatus ?? "queued"}
          message={streamEvent?.message}
          progress={streamEvent?.progress}
          className="mt-3"
        />
      )}
      {error && !isScanning && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#F43F5E]/30 bg-[#F43F5E]/[0.06] px-4 py-3 text-left text-[13px] text-[#FB7185]"
        >
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
