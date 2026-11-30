import type { ReactNode } from "react";
import { AlertTriangle, Check, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import {
  accentInk,
  type SensoryLayerId,
  type SensoryStoryLayer,
} from "./layers";

/*
 * Micro-telemetry proof cards — one concrete, scanner-shaped readout per
 * layer. Labelled "Sample telemetry": illustrative outputs for a fictional
 * example.app, not the visitor's own site. Signal Mint marks passes only.
 */

const MINT = "#34D399";
const DANGER = "#F43F5E";

function Meter({
  label,
  value,
  display,
  color,
}: {
  label: string;
  value: number;
  display: string;
  color: string;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 font-mono text-[11px]">
        <span className="text-[#C9CEDB]">{label}</span>
        <span className="parsory-tabular font-semibold" style={{ color }}>
          {display}
        </span>
      </div>
      <div aria-hidden="true" className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.06]">
        <div className="h-full" style={{ width: `${value}%` }}>
          <div className="parsory-meter-fill h-full rounded-full" style={{ background: color }} />
        </div>
      </div>
    </div>
  );
}

function StatusChip({ ok, children }: { ok: boolean; children: ReactNode }) {
  const Icon = ok ? Check : X;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider",
        ok
          ? "border-[#34D399]/30 bg-[#34D399]/[0.07] text-[#34D399]"
          : "border-[#F43F5E]/30 bg-[#F43F5E]/[0.08] text-[#FB7185]",
      )}
    >
      <Icon aria-hidden="true" className="h-3 w-3" strokeWidth={2.5} />
      {children}
    </span>
  );
}

function PerceiveProof() {
  return (
    <div className="space-y-2.5">
      <Meter label="Raw HTTP text" value={17} display="17%" color={DANGER} />
      <Meter label="Hydrated DOM text" value={100} display="100%" color="#8F84FF" />
      <p className="flex items-center gap-1.5 rounded-lg border border-[#F43F5E]/25 bg-[#F43F5E]/[0.06] px-2.5 py-1.5 font-mono text-[11px] text-[#FB7185]">
        <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
        Client-side render: 83% of copy invisible without JS
      </p>
    </div>
  );
}

const CRAWLER_ROWS = [
  { agent: "GPTBot", status: "ALLOW", ok: true },
  { agent: "ClaudeBot", status: "ALLOW", ok: true },
  { agent: "/llms.txt", status: "404", ok: false },
] as const;

function ParseProof() {
  return (
    <ul className="divide-y divide-white/[0.05] font-mono text-xs">
      {CRAWLER_ROWS.map((row) => (
        <li key={row.agent} className="flex items-center justify-between gap-3 py-1.5 first:pt-0 last:pb-0">
          <span className="text-[#E6E9F5]">{row.agent}</span>
          <StatusChip ok={row.ok}>{row.status}</StatusChip>
        </li>
      ))}
    </ul>
  );
}

function StructureProof() {
  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="parsory-tabular font-mono text-xl font-semibold leading-none text-[#E6E9F5]">
            84%<span className="ml-1.5 text-[11px] font-normal text-[#9BA3B3]">semantic</span>
          </p>
          <p className="mt-1.5 font-mono text-[11px] text-[#C79BFA]">
            &lt;main&gt;, &lt;article&gt;, &lt;nav&gt;
          </p>
        </div>
        <p className="text-right font-mono text-[11px] leading-snug text-[#9BA3B3]">
          vs <span className="parsory-tabular text-[#FFB27A]">1,420</span>
          <br />
          nested &lt;div&gt;s
        </p>
      </div>
      <div aria-hidden="true" className="mt-3 flex h-1 overflow-hidden rounded-full bg-white/[0.06]">
        <div className="h-full" style={{ width: "84%" }}>
          <div className="parsory-meter-fill h-full bg-[#A855F7]" />
        </div>
      </div>
    </div>
  );
}

const VERIFIED_ENTITIES = ["Organization", "Product", "Offer", "JSON-LD"] as const;

function ExtractProof() {
  return (
    <div>
      <p className="font-mono text-[11px] text-[#9BA3B3]">Verified entities · 4 of 4</p>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {VERIFIED_ENTITIES.map((entity) => (
          <li
            key={entity}
            className="inline-flex items-center gap-1 rounded-md border border-[#34D399]/25 bg-[#34D399]/[0.06] px-2 py-1 font-mono text-[11px] text-[#34D399]"
          >
            <Check aria-hidden="true" className="h-3 w-3" strokeWidth={2.5} />
            {entity}
          </li>
        ))}
      </ul>
    </div>
  );
}

function CodeTile({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg border border-white/[0.06] bg-[#09090F] px-2.5 py-2">
      <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#7D8597]">{title}</p>
      {/* Lines are sized to fit; overflow scrolls instead of clipping characters. */}
      <pre className="mt-1.5 overflow-x-auto font-mono text-[10.5px] leading-[1.6] text-[#9BA3B3]">{children}</pre>
    </div>
  );
}

function UnderstandProof() {
  const key = "text-[#C4A1FF]";
  const str = "text-[#FFC48A]";
  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <p className="font-mono text-[11px] text-[#9BA3B3]">Agent-ready output</p>
        <p className="parsory-tabular text-right font-mono leading-none" style={{ color: MINT }}>
          <span className="text-xl font-semibold">96</span>
          <span className="text-[11px] opacity-75">/100</span>
          <span className="ml-2 text-[10px] font-medium uppercase tracking-[0.12em]">Agent-Ready</span>
        </p>
      </div>
      {/* Two tiles side by side only when both fit their longest line. */}
      <div className="mt-2.5 grid grid-cols-1 gap-2 @xs:grid-cols-2">
        <CodeTile title="agent.json">
          {"{\n "}
          <span className={key}>&quot;type&quot;</span>: <span className={str}>&quot;Product&quot;</span>
          {",\n "}
          <span className={key}>&quot;entities&quot;</span>: <span className="text-[#FF8A3D]">4</span>
          {"\n}"}
        </CodeTile>
        <CodeTile title="llms.txt">
          <span className="text-[#E6E9F5]"># example.app</span>
          {"\n- "}
          <span className={key}>[Pricing]</span>(/pricing)
          {"\n- "}
          <span className={key}>[Docs]</span>(/docs)
        </CodeTile>
      </div>
    </div>
  );
}

const PROOFS: Record<SensoryLayerId, () => ReactNode> = {
  perceive: PerceiveProof,
  parse: ParseProof,
  structure: StructureProof,
  extract: ExtractProof,
  understand: UnderstandProof,
};

export function LayerTelemetryProof({ layer }: { layer: SensoryStoryLayer }) {
  const Proof = PROOFS[layer.id];
  return (
    <div className="@container relative overflow-hidden rounded-xl border border-white/[0.07] bg-[#0B0B12] p-4">
      <span
        aria-hidden="true"
        className="absolute inset-x-4 top-0 h-px"
        style={{ background: `linear-gradient(90deg, transparent, ${layer.accent}, transparent)` }}
      />
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7D8597]">Sample telemetry</p>
      <div className="mt-3">
        <Proof />
      </div>
      <p className="mt-3 flex items-baseline gap-2 border-t border-white/[0.05] pt-2.5 font-mono text-[10px] text-[#7D8597]">
        <span className="uppercase tracking-[0.14em]">Signal</span>
        <span className="min-w-0 truncate" style={{ color: accentInk(layer.accent, 0.3) }}>
          {layer.signal}
        </span>
      </p>
    </div>
  );
}
