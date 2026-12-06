import { ArrowDown, CheckCircle2, Download, Lock, RefreshCw, ScanEye } from "lucide-react";
import { GHOST_BUTTON, PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/buttons";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { GenerativeUiPreview, PaidTier } from "@/types/scan";

const CONFIDENCE_META: Record<GenerativeUiPreview["before"]["agentConfidence"], { label: string; ink: string; accent: string }> = {
  low: { label: "Low agent confidence", ink: "#FB7185", accent: "#F43F5E" },
  medium: { label: "Medium agent confidence", ink: "#FF8A3D", accent: "#FF8A3D" },
  high: { label: "High agent confidence", ink: "#34D399", accent: "#34D399" },
};

interface GenerativeUiLensPanelProps {
  preview: GenerativeUiPreview | null | undefined;
  domain: string;
  /** Deep report access (Headless Kit Pass unlock or Pro). */
  unlocked: boolean;
  isPro: boolean;
  /** Session still loading: hide the plan-dependent secondary action. */
  resolving?: boolean;
  downloadingKit: boolean;
  onUnlock: (tier: PaidTier) => void;
  onDownloadKit: () => void;
  onRescan?: () => void;
  rescanning?: boolean;
  /** In-page anchor of the hosted surface panel, linked for Pro viewers. */
  hostedSurfaceHref?: string;
  className?: string;
}

function Fact({ label, value, tone = "plain" }: { label: string; value: string; tone?: "plain" | "risk" | "ok" }) {
  return (
    <div className="min-w-0 bg-[#0B0B12] px-3.5 py-3">
      <dt className="text-[11px] text-[#7D8597]">{label}</dt>
      <dd
        className={cn(
          "mt-1 font-mono text-[13px] font-semibold leading-snug [overflow-wrap:anywhere]",
          tone === "risk" ? "text-[#FB7185]" : tone === "ok" ? "text-[#34D399]" : "text-[#F5F6FA]",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

/**
 * The Generative-UI lens: what an AI agent can assemble about the domain for
 * a buyer today (measured, fully free) next to what the headless bridge
 * compiles. The "after" column is a plain obsidian frame: its artifacts ship
 * in the Headless Kit or run hosted on Pro, nothing is blurred.
 */
export function GenerativeUiLensPanel({
  preview,
  domain,
  unlocked,
  isPro,
  resolving = false,
  downloadingKit,
  onUnlock,
  onDownloadKit,
  onRescan,
  rescanning = false,
  hostedSurfaceHref,
  className,
}: GenerativeUiLensPanelProps) {
  if (!preview) {
    return (
      <section aria-labelledby="genui-lens-title" className={cn(PANEL_CLASS, "p-5", className)}>
        <PanelHeader
          titleId="genui-lens-title"
          icon={<ScanEye className="h-4 w-4 text-[#9BA3B3]" />}
          title="Generative-UI lens"
          description="This scan predates the lens. Rescan to see what an AI agent can assemble about this domain for a buyer today."
          actions={
            onRescan ? (
              <button
                type="button"
                disabled={rescanning}
                onClick={onRescan}
                className={cn(GHOST_BUTTON, "h-11 px-3.5 text-xs sm:h-9")}
              >
                <RefreshCw
                  aria-hidden="true"
                  className={cn("h-3.5 w-3.5", rescanning && "animate-spin motion-reduce:animate-none")}
                />
                {rescanning ? "Restarting…" : "Rescan now"}
              </button>
            ) : undefined
          }
        />
      </section>
    );
  }

  const { before, after } = preview;
  const confidence = CONFIDENCE_META[before.agentConfidence] ?? CONFIDENCE_META.low;
  const blindSpots = Array.isArray(before.blindSpots) ? before.blindSpots : [];
  const tools = Array.isArray(after.suggestedTools) ? after.suggestedTools : [];
  const callable = Number.isFinite(before.callableActionsCount) ? before.callableActionsCount : 0;

  return (
    <section aria-labelledby="genui-lens-title" className={cn(PANEL_CLASS, "overflow-hidden", className)}>
      <div className="p-5 pb-4">
        <PanelHeader
          titleId="genui-lens-title"
          icon={<ScanEye className="h-4 w-4 text-[#9BA3B3]" />}
          title="Generative-UI lens"
          description={`What an AI agent can assemble about ${domain} for a buyer today, and what the headless bridge compiles.`}
        />
      </div>

      <div className="grid gap-px border-t border-white/[0.06] bg-white/[0.06] lg:grid-cols-2">
        {/* Today: measured, 100% visible in the free tier */}
        <div className="flex min-w-0 flex-col bg-[#101018] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-[#E6E9F5]">
              Today <span className="font-normal text-[#7D8597]">&middot; Measured perception</span>
            </h3>
            <span
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium"
              style={{ color: confidence.ink, borderColor: `${confidence.accent}4D`, backgroundColor: `${confidence.accent}14` }}
            >
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: confidence.accent }} />
              {confidence.label}
            </span>
          </div>

          <figure className="mt-4 rounded-xl border border-white/[0.06] bg-[#0B0B12] px-4 py-3">
            <figcaption className="text-[11px] text-[#7D8597]">What a non-rendering agent reads</figcaption>
            <blockquote className="mt-1.5 break-words text-[13px] leading-relaxed text-[#C9CEDB]">
              &ldquo;{before.visibleSummary || "No readable summary in the raw response."}&rdquo;
            </blockquote>
          </figure>

          <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.06]">
            <Fact
              label="Machine-verified price"
              value={before.detectedPrice ?? "None found"}
              tone={before.detectedPrice ? "ok" : "risk"}
            />
            <Fact label="Callable actions" value={String(callable)} tone={callable > 0 ? "ok" : "risk"} />
          </dl>

          <div className="mt-4">
            <p className="text-xs font-medium text-[#9BA3B3]">
              Blind spots <span className="parsory-tabular font-mono text-[#FB7185]">{blindSpots.length}</span>
            </p>
            {blindSpots.length > 0 ? (
              <ul className="mt-2 space-y-1.5">
                {blindSpots.map((spot, index) => (
                  <li key={`${index}-${spot}`} className="flex items-start gap-2 text-xs leading-relaxed text-[#C9CEDB]">
                    <span aria-hidden="true" className="mt-[0.45rem] h-1 w-1 shrink-0 rounded-full bg-[#F43F5E]" />
                    <span className="min-w-0 break-words">{spot}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 flex items-center gap-2 text-xs text-[#34D399]">
                <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                No blind spots measured.
              </p>
            )}
          </div>
        </div>

        {/* After: what the bridge compiles; artifacts ship in the kit or hosted on Pro */}
        <div className="flex min-w-0 flex-col bg-[#0D0D15] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-[#E6E9F5]">
              After Parsory <span className="font-normal text-[#7D8597]">&middot; Headless bridge</span>
            </h3>
            {unlocked ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/30 bg-[#34D399]/[0.08] px-2.5 py-1 text-xs font-medium text-[#34D399]">
                <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                Unlocked
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6A5CFF]/35 bg-[#6A5CFF]/10 px-2.5 py-1 text-xs font-medium text-[#C4BDFF]">
                <Lock aria-hidden="true" className="h-3 w-3" />
                Artifacts locked
              </span>
            )}
          </div>

          <div className="mt-4 rounded-xl border border-[#6A5CFF]/25 bg-[#0B0B12] px-4 py-3.5">
            <p className="text-[11px] text-[#7D8597]">Verified headline</p>
            <p className="mt-1 break-words text-[14px] font-medium leading-snug text-[#F5F6FA]">{after.headline || domain}</p>

            <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-white/[0.06] bg-white/[0.06]">
              <Fact label="Offer price for agents" value={after.verifiedPrice ?? "Add an Offer price"} tone={after.verifiedPrice ? "ok" : "plain"} />
              <Fact label="Read-only MCP tools" value={String(tools.length)} />
            </dl>

            {tools.length > 0 && (
              <ul aria-label="Compiled MCP tools" className="mt-3 flex flex-wrap gap-1.5">
                {tools.map((tool) => (
                  <li key={tool} className="rounded-md border border-white/[0.08] bg-[#101018] px-2 py-1 font-mono text-[11px] text-[#E6E9F5]">
                    {tool}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 break-words text-xs leading-relaxed text-[#9BA3B3]">{after.bridgeSummary}</p>
          </div>

          <div className="mt-auto pt-4">
            {unlocked ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  disabled={downloadingKit}
                  onClick={onDownloadKit}
                  className={cn(PRIMARY_BUTTON, "h-11 px-4 text-sm")}
                >
                  {downloadingKit ? (
                    <span aria-hidden="true" className="parsory-spinner h-4 w-4" />
                  ) : (
                    <Download aria-hidden="true" className="h-4 w-4" />
                  )}
                  {downloadingKit ? "Building ZIP…" : "Download Headless Kit ZIP"}
                </button>
                {resolving ? null : isPro && hostedSurfaceHref ? (
                  <a href={hostedSurfaceHref} className={cn(GHOST_BUTTON, "h-11 px-4 text-sm")}>
                    <ArrowDown aria-hidden="true" className="h-4 w-4" />
                    Hosted surface
                  </a>
                ) : !isPro ? (
                  <button type="button" onClick={() => onUnlock("pro_monthly")} className={cn(GHOST_BUTTON, "h-11 px-4 text-sm")}>
                    Host it live &middot; 18.95 €/mo
                  </button>
                ) : null}
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <button type="button" onClick={() => onUnlock("pro_monthly")} className={cn(PRIMARY_BUTTON, "h-11 px-4 text-sm")}>
                    Launch Hosted Surface &middot; 18.95 €/mo
                  </button>
                  <button type="button" onClick={() => onUnlock("audit_pass")} className={cn(SECONDARY_BUTTON, "h-11 px-4 text-sm")}>
                    Self-Host Kit &middot; 8.99 € &middot; 3 unlocks
                  </button>
                </div>
                <p className="mt-2.5 text-[11px] leading-relaxed text-[#7D8597]">
                  Final prices, 0% VAT (§ 19 UStG). Your human storefront stays untouched.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
