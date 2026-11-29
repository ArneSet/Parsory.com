"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, FileCode2, FolderTree, Gauge, PackageCheck } from "lucide-react";
import { PRIMARY_BUTTON, PRIMARY_BUTTON_SHINE } from "@/components/ui/buttons";
import { EYEBROW_CLASS, PANEL_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";

const DELIVERABLES = [
  { label: "Agent Readability score", Icon: Gauge },
  { label: "DOM structure map", Icon: FolderTree },
  { label: "Generated llms.txt", Icon: FileCode2 },
  { label: "Fix-Pack ZIP", Icon: PackageCheck },
] as const;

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
    <div className="mx-auto w-full max-w-2xl px-4 pb-20 pt-12 sm:px-6 sm:pt-20">
      <section
        aria-labelledby="unscanned-title"
        className={cn(PANEL_CLASS, "isolate rounded-[2rem] px-6 pb-8 pt-10 text-center sm:px-12 sm:pb-10 sm:pt-12")}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
          <div className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_0%,rgba(106,92,255,0.28),transparent_70%),radial-gradient(45%_45%_at_90%_100%,rgba(255,138,61,0.14),transparent_70%)]" />
          <div className="parsory-mesh-grid absolute inset-0 opacity-70" />
          <div className="parsory-noise absolute inset-0" />
        </div>
        <div aria-hidden="true" className="parsory-hairline absolute inset-x-12 top-0" />

        <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
          <span
            aria-hidden="true"
            className="parsory-breathe absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(168,85,247,0.5),rgba(255,138,61,0.16)_55%,transparent_72%)] blur-md"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/logos/ribbon.svg"
            alt=""
            aria-hidden="true"
            width={46}
            height={48}
            className="relative h-12 w-auto drop-shadow-[0_6px_18px_rgba(106,92,255,0.6)]"
          />
        </div>

        <p className={cn(EYEBROW_CLASS, "mt-6 text-[#C4A1FF]")}>Public agent-readiness index</p>
        <h1
          id="unscanned-title"
          className="mt-3 font-display text-2xl font-bold tracking-[-0.03em] text-[#E6E9F5] sm:text-[2rem] sm:leading-tight"
        >
          No public report for <span className="text-[#C4A1FF] [overflow-wrap:anywhere]">{domain}</span> yet
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#9BA3B3]">
          Run a free deterministic scan to see how AI agents parse, perceive and understand this site,
          and publish its report here.
        </p>

        <ul className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-2 text-left">
          {DELIVERABLES.map(({ label, Icon }) => (
            <li
              key={label}
              className="flex min-w-0 items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0B0B12]/60 px-3 py-2 text-xs text-[#C9CEDB]"
            >
              <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#A9A1FF]" />
              <span className="min-w-0 truncate">{label}</span>
            </li>
          ))}
        </ul>

        {error && (
          <div
            role="alert"
            className="mx-auto mt-5 flex max-w-md items-start gap-2 rounded-xl border border-[#F43F5E]/35 bg-[#F43F5E]/[0.08] px-4 py-2.5 text-left text-xs text-[#FB7185]"
          >
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleScan()}
          className={cn(PRIMARY_BUTTON, "mt-7 h-12 w-full max-w-sm px-6 text-[15px] sm:w-auto")}
        >
          <span aria-hidden="true" className={PRIMARY_BUTTON_SHINE} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={loading ? "/brand/ui/loader-lite.svg" : "/brand/logos/ribbon.svg"}
            alt=""
            aria-hidden="true"
            width={20}
            height={20}
            className="relative h-5 w-5 object-contain"
          />
          <span className="relative min-w-0 truncate">{loading ? "Launching scan…" : `Scan https://${domain}`}</span>
          {!loading && <ArrowRight aria-hidden="true" className="relative h-4 w-4 shrink-0 transition-transform duration-300 group-hover/btn:translate-x-0.5" />}
        </button>
        <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-[#9BA3B3]">
          Free &middot; no login required &middot; deterministic
        </p>
      </section>
    </div>
  );
}
