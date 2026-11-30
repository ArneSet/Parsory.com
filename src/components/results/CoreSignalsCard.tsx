import { Check, X } from "lucide-react";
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
  { key: "structuredData", label: "Structured data", detail: (d) => d.schemaTypes },
];

export function countVerifiedSignals(checks: MetadataChecks | null): number {
  return CORE_SIGNALS.filter((signal) => Boolean(checks?.[signal.key])).length;
}

/**
 * The four core metadata signals behind Metadata Integrity as hairline rows:
 * label, detected value preview and a verified / missing mark.
 */
export function CoreSignalsList({ checks }: { checks: MetadataChecks | null }) {
  const details: Details = checks?.details ?? {};
  return (
    <ul aria-label="Core metadata signals" className="mt-4 divide-y divide-white/[0.05] border-t border-white/[0.06]">
      {CORE_SIGNALS.map((signal) => {
        const ok = Boolean(checks?.[signal.key]);
        const preview = signal.detail(details) ?? null;
        return (
          <li key={signal.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#E6E9F5]">{signal.label}</p>
              <p
                className={ok ? "truncate font-mono text-[11px] text-[#9BA3B3]" : "truncate font-mono text-[11px] text-[#7D8597]"}
                title={preview ?? undefined}
              >
                {preview ?? "Not detected"}
              </p>
            </div>
            {ok ? (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#34D399]">
                <Check aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.75} />
                Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#FB7185]">
                <X aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.75} />
                Missing
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
