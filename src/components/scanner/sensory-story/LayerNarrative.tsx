import { LayerTelemetryProof } from "./LayerTelemetryProof";
import { accentInk, type SensoryStoryLayer } from "./layers";

/** Index + badge, Sora headline, two-line explanation and the proof card. */
export function LayerNarrative({ layer }: { layer: SensoryStoryLayer }) {
  const Icon = layer.icon;
  const ink = accentInk(layer.accent);
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="parsory-tabular font-mono text-xs font-semibold text-[#9BA3B3]">
          <span style={{ color: ink }}>{layer.index}</span> / 05
        </span>
        <span
          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.18em]"
          style={{
            color: ink,
            borderColor: `${layer.accent}59`,
            backgroundColor: `${layer.accent}17`,
            boxShadow: `0 0 18px -6px ${layer.accent}`,
          }}
        >
          <Icon aria-hidden="true" className="h-3.5 w-3.5" />
          {layer.name}
        </span>
      </div>
      <h3 className="mt-4 font-display text-2xl font-semibold leading-tight tracking-[-0.02em] text-[#E6E9F5] xl:text-[1.75rem]">
        {layer.tagline}
      </h3>
      <p className="mt-2.5 max-w-md text-sm leading-relaxed text-[#9BA3B3]">{layer.summary}</p>
      <div className="mt-5">
        <LayerTelemetryProof layer={layer} />
      </div>
    </div>
  );
}
