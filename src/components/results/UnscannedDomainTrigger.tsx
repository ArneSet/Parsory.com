"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Globe } from "lucide-react";
import { ApertureSpinner } from "@/components/brand/ApertureSpinner";

export function UnscannedDomainTrigger({ domain }: { domain: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleScan = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ url: `https://${domain}`, filterMode: "full" }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        scanId?: string;
        error?: string;
      };
      if (!res.ok || !data.scanId) {
        throw new Error(data.error || "Unable to launch scan.");
      }
      router.push(`/scan/${data.scanId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start scan.");
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
      <div className="rounded-2xl border border-[rgba(155,163,179,0.16)] bg-[#131320] p-10">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#6A5CFF]/35 bg-[#0B0B12] text-[#6A5CFF]">
          <Globe className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold text-[#E6E9F5]">
          No Public Report for {domain} Yet
        </h1>
        <p className="mt-2 text-sm text-[#9BA3B3]">
          Launch an instant deterministic scan to measure Agent Readability,
          Metadata Integrity, DOM structure, and generate a ready-to-deploy{" "}
          <code className="text-[#E6E9F5]">llms.txt</code>.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-4 py-2.5 text-xs text-[#F43F5E]">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleScan()}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#6A5CFF] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#5B4DF0] disabled:opacity-60"
        >
          {loading ? (
            <>
              <ApertureSpinner size={16} spinning />
              <span>Launching Scan...</span>
            </>
          ) : (
            <>
              <span>Scan https://{domain}</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
