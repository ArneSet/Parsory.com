"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, FileCode2, FolderTree, Gauge, PackageCheck } from "lucide-react";
import { PRIMARY_BUTTON } from "@/components/ui/buttons";
import { EYEBROW_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";

const DELIVERABLES = [
  { label: "Agent readability score", Icon: Gauge },
  { label: "DOM structure map", Icon: FolderTree },
  { label: "Generated llms.txt", Icon: FileCode2 },
  { label: "Fix-Pack ZIP", Icon: PackageCheck },
] as const;

/** Empty public report: a command prompt that launches the first scan of the domain. */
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
      const data = (await res.json().catch(() => ({}))) as { scanId?: string; error?: string };
      if (!res.ok || !data.scanId) {
        throw new Error(data.error || "Unable to launch the scan.");
      }
      router.push(`/scan/${data.scanId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start the scan.");
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-24 pt-12 sm:px-6 sm:pt-20">
      <section aria-labelledby="unscanned-title" className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101018]">
        <div className="px-6 pb-6 pt-7 sm:px-8 sm:pt-8">
          <p className={EYEBROW_CLASS}>Public agent-readiness index</p>
          <h1
            id="unscanned-title"
            className="mt-2 text-balance font-display text-2xl font-semibold tracking-[-0.02em] text-[#F3F4F8] sm:text-[1.75rem] sm:leading-tight"
          >
            No public report for <span className="[overflow-wrap:anywhere]">{domain}</span> yet
          </h1>
          <p className="mt-2 text-pretty text-sm leading-relaxed text-[#9BA3B3]">
            Run a free deterministic scan to see how AI agents parse, perceive and understand this site. The report is
            published here when it finishes.
          </p>
        </div>

        <div className="border-y border-white/[0.06] bg-[#0B0B12] px-6 py-4 font-mono text-[13px] sm:px-8" aria-hidden="true">
          <span className="text-[#7D8597]">$ </span>
          <span className="text-[#C9CEDB]">parsory scan </span>
          <span className="text-[#F3F4F8] [overflow-wrap:anywhere]">https://{domain}</span>
          <span className="parsory-caret ml-1 inline-block h-3.5 w-[7px] translate-y-0.5 bg-[#C9CEDB]" />
        </div>

        <div className="px-6 pb-7 pt-6 sm:px-8">
          <ul className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
            {DELIVERABLES.map(({ label, Icon }) => (
              <li key={label} className="flex min-w-0 items-center gap-2.5 text-[13px] text-[#C9CEDB]">
                <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-[#7D8597]" />
                <span className="min-w-0 truncate">{label}</span>
              </li>
            ))}
          </ul>

          {error && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-2 rounded-lg border border-[#F43F5E]/30 bg-[#F43F5E]/[0.06] px-3.5 py-2.5 text-xs text-[#FB7185]"
            >
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleScan()}
              className={cn(PRIMARY_BUTTON, "h-11 w-full px-5 text-sm sm:w-auto")}
            >
              {loading && <span aria-hidden="true" className="parsory-spinner h-4 w-4 shrink-0" />}
              <span className="min-w-0 truncate">{loading ? "Launching scan…" : `Scan ${domain} now`}</span>
              {!loading && (
                <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
              )}
            </button>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D8597]">
              Free &middot; no login &middot; deterministic
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
