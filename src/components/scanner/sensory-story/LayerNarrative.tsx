import { BrandIcon } from "@/components/brand/BrandIcon";
import { cn } from "@/lib/utils/cn";
import { LayerTelemetryProof } from "./LayerTelemetryProof";
import { accentInk, type SensoryStoryLayer } from "./layers";

/** Chapter index + layer name, headline, two-line explanation and the proof card. */
export function LayerNarrative({
  layer,
  compact = false,
}: {
  layer: SensoryStoryLayer;
  /** Tighter rhythm for the pinned desktop stage. */
  compact?: boolean;
}) {
  const ink = accentInk(layer.accent);
  return (
    <div>
      <p className="flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.14em]">
        <span className="parsory-tabular text-[#7D8597]">
          <span style={{ color: ink }}>{layer.index}</span> / 05
        </span>
        <span aria-hidden="true" className="h-3 w-px bg-white/[0.12]" />
        <span className="inline-flex items-center gap-1.5" style={{ color: ink }}>
          <BrandIcon name={layer.icon} className="h-3.5 w-3.5" />
          {layer.name}
        </span>
      </p>
      <h3
        className={cn(
          "font-display font-semibold leading-tight tracking-[-0.025em] text-[#F3F4F8]",
          compact
            ? "mt-3 text-[1.5rem] xl:text-[1.7rem] [@media(max-height:760px)]:text-[1.35rem]"
            : "mt-3 text-2xl",
        )}
      >
        {layer.tagline}
      </h3>
      <p className="mt-2.5 max-w-md text-[14px] leading-relaxed text-[#9BA3B3]">{layer.summary}</p>
      <div className={cn(compact ? "mt-5 [@media(max-height:760px)]:mt-3.5" : "mt-5")}>
        <LayerTelemetryProof layer={layer} />
      </div>
    </div>
  );
}
