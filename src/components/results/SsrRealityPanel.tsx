import { AlertTriangle } from "lucide-react";
import { PANEL_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { MachineOutputJson } from "@/types/scan";
import { formatCount, formatPercent, readSsrReality, TONE_COLORS } from "./report-model";

const VERDICT_LABEL = { pass: "Server-rendered", warn: "Partial SSR", fail: "JS-dependent" } as const;

function TextBar({ label, sublabel, chars, max, fill }: { label: string; sublabel: string; chars: number; max: number; fill: string }) {
  const width = max > 0 ? Math.max(chars > 0 ? 1.5 : 0, (chars / max) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 text-xs text-[#C9CEDB]">
          {label} <span className="font-mono text-[10px] text-[#7D8597]">{sublabel}</span>
        </p>
        <p className="parsory-tabular shrink-0 font-mono text-xs text-[#E6E9F5]">
          {formatCount(chars)} <span className="text-[10px] text-[#7D8597]">chars</span>
        </p>
      </div>
      <div aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <span className="block h-full rounded-full" style={{ width: `${width}%`, backgroundColor: fill }} />
      </div>
    </div>
  );
}

/**
 * What HTTP-only AI crawlers receive (raw HTML text) next to what Chromium
 * renders after JavaScript, plus the SSR retention ratio. Under 50% retention
 * a CSR blind-spot diagnostic spells out how much text needs JavaScript.
 */
export function SsrRealityPanel({ telemetry, className }: { telemetry: MachineOutputJson["telemetry"] | null | undefined; className?: string }) {
  const reality = readSsrReality(telemetry);

  return (
    <section aria-labelledby="ssr-reality-title" className={cn(PANEL_CLASS, "flex flex-col p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 id="ssr-reality-title" className="text-[13px] font-medium leading-snug text-[#C9CEDB]">
          SSR vs. hydrated reality
        </h2>
        {reality && (
          <span
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]"
            style={{
              color: TONE_COLORS[reality.verdict].ink,
              borderColor: `${TONE_COLORS[reality.verdict].accent}4D`,
              backgroundColor: `${TONE_COLORS[reality.verdict].accent}14`,
            }}
          >
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: TONE_COLORS[reality.verdict].accent }} />
            {VERDICT_LABEL[reality.verdict]}
          </span>
        )}
      </div>

      {!reality ? (
        <p className="mt-4 text-xs leading-relaxed text-[#9BA3B3]">SSR telemetry is unavailable for this scan.</p>
      ) : (
        <>
          <p className="mt-4 flex items-baseline gap-2">
            {/* Proportional figures: a monospace "." would read as "17 . 1%". */}
            <span className="parsory-tabular font-display text-[2.25rem] font-semibold leading-none tracking-[-0.03em] text-[#F3F4F8]">
              {formatPercent(reality.retention)}
            </span>
            <span className="font-mono text-xs text-[#7D8597]">SSR retention</span>
          </p>

          <div className="mt-5 flex flex-col gap-3.5">
            <TextBar
              label="Raw HTTP HTML"
              sublabel="curl · non-JS crawlers"
              chars={reality.rawChars}
              max={Math.max(reality.rawChars, reality.renderedChars)}
              fill={TONE_COLORS[reality.verdict].accent}
            />
            <TextBar
              label="Hydrated DOM"
              sublabel="Chromium · after JS"
              chars={reality.renderedChars}
              max={Math.max(reality.rawChars, reality.renderedChars)}
              fill="#9BA3B3"
            />
          </div>

          {reality.blindSpot ? (
            <p
              className="mt-5 flex gap-2.5 rounded-lg border px-3 py-2.5 text-xs leading-relaxed"
              style={{
                color: TONE_COLORS[reality.verdict].ink,
                borderColor: `${TONE_COLORS[reality.verdict].accent}40`,
                backgroundColor: `${TONE_COLORS[reality.verdict].accent}0F`,
              }}
            >
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                <span className="font-semibold">CSR blind spot:</span> {formatPercent(reality.jsOnlyShare)} of page text
                requires JavaScript execution. HTTP-only fetchers read {formatCount(reality.rawChars)} of{" "}
                {formatCount(reality.renderedChars)} characters.
              </span>
            </p>
          ) : (
            <p className="mt-5 text-xs leading-relaxed text-[#9BA3B3]">
              {reality.verdict === "pass"
                ? "Primary copy ships in the initial HTML, so crawlers that never run JavaScript still read it."
                : reality.verdict === "warn"
                  ? "Some copy only appears after hydration. Server-render headings, pricing and key claims."
                  : "The page exposes almost no text, with or without JavaScript."}
            </p>
          )}
        </>
      )}
    </section>
  );
}
