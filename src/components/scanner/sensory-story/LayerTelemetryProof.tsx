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
 * layer. Labelled "Sample telemetry": these are illustrative outputs, not the
 * visitor's own site.
 */

const MINT = "#34D399";
const DANGER = "#F43F5E";
const EMBER = "#FF8A3D";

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
        <span className="text-[#E6E9F5]/80">{label}</span>
        <span className="parsory-tabular font-semibold" style={{ color }}>
          {display}
        </span>
      </div>
      <div aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className="parsory-bar-grow h-full rounded-full"
          style={{
            width: `${value}%`,
            background: color,
            boxShadow: `0 0 10px ${color}99`,
          }}
        />
      </div>
    </div>
  );
}

function StatusChip({ ok, children }: { ok: boolean; children: ReactNode }) {
  const Icon = ok ? Check : X;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider",
        ok
          ? "border-[#34D399]/30 bg-[#34D399]/[0.08] text-[#34D399]"
          : "border-[#F43F5E]/35 bg-[#F43F5E]/[0.1] text-[#F43F5E]",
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
      <Meter label="Raw HTTP" value={17} display="17% text" color={DANGER} />
      <Meter label="Hydrated DOM" value={100} display="100%" color="#8F84FF" />
      <p className="flex items-center gap-1.5 rounded-lg border border-[#F43F5E]/30 bg-[#F43F5E]/[0.08] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#F43F5E]">
        <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
        CSR Blind Spot Detected
      </p>
    </div>
  );
}

const CRAWLER_ROWS = [
  { agent: "GPTBot", status: "ALLOW", ok: true },
  { agent: "ClaudeBot", status: "ALLOW", ok: true },
  { agent: "/llms.txt", status: "MISSING", ok: false },
] as const;

function ParseProof() {
  return (
    <ul className="divide-y divide-white/[0.05] font-mono text-xs">
      {CRAWLER_ROWS.map((row) => (
        <li key={row.agent} className="flex items-center justify-between gap-3 py-1.5 first:pt-0 last:pb-0">
          <span className="text-[#E6E9F5]/85">{row.agent}</span>
          <StatusChip ok={row.ok}>{row.status}</StatusChip>
        </li>
      ))}
    </ul>
  );
}

function StructureProof() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-2">
      <div className="rounded-xl border border-[#A855F7]/30 bg-[#A855F7]/[0.08] p-2.5">
        <p className="font-mono text-[11px] font-semibold text-[#C79BFA]">
          &lt;main&gt; + &lt;article&gt;
        </p>
        <p className="mt-1 text-[11px] text-[#9BA3B3]">semantic ratio</p>
      </div>
      <span className="self-center font-mono text-[10px] uppercase tracking-widest text-[#9BA3B3]/70">
        vs
      </span>
      <div className="rounded-xl border border-[#FF8A3D]/30 bg-[#FF8A3D]/[0.08] p-2.5">
        <p className="parsory-tabular font-mono text-sm font-bold leading-none text-[#FF8A3D]">1,420</p>
        <p className="mt-1.5 text-[11px] text-[#9BA3B3]">nested &lt;div&gt;s</p>
      </div>
    </div>
  );
}

const VERIFIED_ENTITIES = ["Organization", "Product", "Pricing", "JSON-LD"] as const;

function ExtractProof() {
  return (
    <div>
      <p className="text-[11px] text-[#9BA3B3]">Verified entities</p>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {VERIFIED_ENTITIES.map((entity) => (
          <li
            key={entity}
            className="inline-flex items-center gap-1 rounded-full border border-[#34D399]/30 bg-[#34D399]/[0.08] px-2.5 py-1 font-mono text-[11px] text-[#34D399]"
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
    <div className="min-w-0 rounded-xl border border-white/[0.06] bg-[#0B0B12]/80 p-2">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9BA3B3]">
        {title}
      </p>
      <pre className="mt-1.5 overflow-hidden font-mono text-[10px] leading-[1.6] text-[#9BA3B3]">
        {children}
      </pre>
    </div>
  );
}

function UnderstandProof() {
  const key = "text-[#C79BFA]";
  const str = "text-[#FFC48A]";
  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <p className="text-[11px] text-[#9BA3B3]">Agent-ready output</p>
        <p className="parsory-tabular text-right font-mono leading-none" style={{ color: MINT }}>
          <span className="text-2xl font-bold">96</span>
          <span className="text-xs opacity-75">/100</span>
          <span className="mt-1 block text-[9px] font-semibold uppercase tracking-[0.18em] opacity-85">
            Agent-Ready
          </span>
        </p>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <CodeTile title="{ JSON }">
          {"{\n  "}
          <span className={key}>&quot;type&quot;</span>: <span className={str}>&quot;Product&quot;</span>
          {",\n  "}
          <span className={key}>&quot;entities&quot;</span>: <span style={{ color: MINT }}>4</span>
          {",\n  "}
          <span className={key}>&quot;ready&quot;</span>: <span style={{ color: MINT }}>true</span>
          {"\n}"}
        </CodeTile>
        <CodeTile title="llms.txt">
          <span className="text-[#E6E9F5]"># Acme Cloud</span>
          {"\n"}
          <span style={{ color: EMBER }}>&gt; Agent context</span>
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
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-[rgba(8,8,14,0.66)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
      <span
        aria-hidden="true"
        className="absolute inset-x-4 top-0 h-px"
        style={{ background: `linear-gradient(90deg, transparent, ${layer.accent}, transparent)` }}
      />
      <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9BA3B3]/80">
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: layer.accent, boxShadow: `0 0 8px ${layer.accent}` }}
        />
        Sample telemetry
      </p>
      <div className="mt-3">
        <Proof />
      </div>
      <p className="mt-3 flex items-baseline gap-2 border-t border-white/[0.05] pt-2.5 font-mono text-[10px] text-[#9BA3B3]/75">
        <span className="uppercase tracking-[0.18em]">Signal</span>
        <span className="min-w-0 truncate" style={{ color: accentInk(layer.accent, 0.2) }}>
          {layer.signal}
        </span>
      </p>
    </div>
  );
}
