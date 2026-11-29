import { Check, ScanSearch, X } from "lucide-react";
import { PANEL_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { MetadataChecks } from "@/types/scan";

type Details = Record<string, string | null>;

const CORE_SIGNALS: Array<{
  key: "title" | "canonicalUrl" | "openGraph" | "structuredData";
  label: string;
  detail: (details: Details) => string | null | undefined;
}> = [
  { key: "title", label: "Title", detail: (d) => d.title },
  { key: "canonicalUrl", label: "Canonical URL", detail: (d) => d.canonicalUrl },
  { key: "openGraph", label: "Open Graph", detail: (d) => d.ogTitle ?? d.ogImage ?? d.ogDescription },
  { key: "structuredData", label: "Structured Data", detail: (d) => d.schemaTypes },
];

/** 4-row verification matrix with razor-sharp pass/fail badges and a detail preview. */
export function CoreSignalsCard({ checks }: { checks: MetadataChecks | null }) {
  const details: Details = checks?.details ?? {};
  const rows = CORE_SIGNALS.map((signal) => ({
    ...signal,
    ok: Boolean(checks?.[signal.key]),
    preview: signal.detail(details) ?? null,
  }));
  const verified = rows.filter((row) => row.ok).length;

  return (
    <section aria-labelledby="core-signals-title" className={cn(PANEL_CLASS, "flex flex-col p-5 sm:p-6")}>
      <div className="flex items-start justify-between gap-3">
        <h2 id="core-signals-title" className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-[#C9CEDB]">
          <ScanSearch aria-hidden="true" className="h-4 w-4 shrink-0 text-[#A9A1FF]" />
          <span className="truncate">Core Signals Verification</span>
        </h2>
        <span className="parsory-tabular shrink-0 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#C9CEDB]">
          {verified}/{rows.length} verified
        </span>
      </div>

      <ul className="mt-4 flex flex-1 flex-col divide-y divide-white/[0.05]">
        {rows.map((row) => (
          <li key={row.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5 first:pt-1 last:pb-0">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-[#E6E9F5]">{row.label}</p>
              <p
                className={cn(
                  "mt-0.5 truncate font-mono text-[11px]",
                  row.preview ? "text-[#9BA3B3]" : "text-[#FB7185]/85",
                )}
                title={row.preview ?? undefined}
              >
                {row.preview ?? "Not detected"}
              </p>
            </div>
            {row.ok ? (
              <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#34D399]/50 bg-[#34D399]/[0.12] text-[#34D399] shadow-[0_0_14px_-3px_rgba(52,211,153,0.85)]">
                <Check aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={3.25} />
                <span className="sr-only">Verified</span>
              </span>
            ) : (
              <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#F43F5E]/50 bg-[#F43F5E]/[0.12] text-[#FB7185] shadow-[0_0_14px_-3px_rgba(244,63,94,0.75)]">
                <X aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={3.25} />
                <span className="sr-only">Missing</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
