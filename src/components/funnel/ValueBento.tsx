import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  FileArchive,
  FileCode2,
  FileText,
  ShieldCheck,
  Terminal,
} from "lucide-react";

/*
 * Three equal-height value cards. Each one shares the same skeleton — header,
 * a micro-UI visual that absorbs any height difference, and a footer pinned
 * to the bottom — so the row stays balanced at every breakpoint.
 */

function BentoCard({
  eyebrow,
  title,
  description,
  accent,
  icon,
  visual,
  footer,
  className,
}: {
  eyebrow: string;
  title: string;
  description: ReactNode;
  accent: string;
  icon: ReactNode;
  visual: ReactNode;
  footer: ReactNode;
  className?: string;
}) {
  return (
    <article
      className={`parsory-glass parsory-specular group relative flex h-full flex-col rounded-3xl p-6 transition-[translate,box-shadow] duration-300 hover:-translate-y-0.5 ${className ?? ""}`}
    >
      {/* Clip the glow on an inner layer so the specular rim stays visible. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
        <div
          className="absolute -right-16 -top-16 h-48 w-48 rounded-full opacity-60 blur-3xl transition-opacity duration-500 group-hover:opacity-90"
          style={{ background: `radial-gradient(circle, ${accent}38, transparent 70%)` }}
        />
      </div>
      <div className="relative flex items-center gap-3">
        <span
          className="flex h-10 w-10 items-center justify-center rounded-xl border bg-[#0B0B12]"
          style={{ borderColor: `${accent}40`, color: accent, boxShadow: `0 0 20px -8px ${accent}` }}
        >
          {icon}
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#9BA3B3]">{eyebrow}</span>
      </div>
      <h3 className="relative mt-5 font-display text-lg font-semibold text-[#E6E9F5]">{title}</h3>
      <p className="relative mt-2 text-sm leading-relaxed text-[#9BA3B3]">{description}</p>
      <div className="relative mt-6 flex flex-1 flex-col">
        <div className="flex flex-1 flex-col justify-center rounded-2xl border border-white/[0.06] bg-[rgba(8,8,14,0.72)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
          {visual}
        </div>
      </div>
      <div className="relative mt-5 flex min-h-6 items-center justify-between gap-3 border-t border-white/[0.06] pt-4 text-xs">
        {footer}
      </div>
    </article>
  );
}

/* Real weights from the deterministic analyzer (10 checks, 100 points). */
const TOP_CHECKS = [
  { label: "SSR Content Availability", points: 14 },
  { label: "AI Crawler Policy", points: 12 },
  { label: "Agent Manifest (/llms.txt)", points: 12 },
  { label: "Schema.org JSON-LD", points: 12 },
] as const;

function CheckEngineVisual() {
  return (
    <div className="font-mono text-[11px]">
      <div className="flex justify-between pb-2 text-[10px] uppercase tracking-[0.18em] text-[#9BA3B3]/70">
        <span>Check</span>
        <span>Pts</span>
      </div>
      <ul className="space-y-2">
        {TOP_CHECKS.map((check) => (
          <li key={check.label} className="flex items-center gap-2">
            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] bg-[#34D399]/15 text-[#34D399]">
              <Check aria-hidden="true" className="h-3 w-3" strokeWidth={3} />
            </span>
            <span className="min-w-0 flex-1 truncate text-[#E6E9F5]/85">{check.label}</span>
            <span className="parsory-tabular text-[#34D399]">+{check.points}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex justify-between border-t border-dashed border-white/[0.08] pt-2 text-[#9BA3B3]">
        <span>+ 6 more checks</span>
        <span className="parsory-tabular font-semibold text-[#E6E9F5]">= 100</span>
      </div>
    </div>
  );
}

const FIX_PACK_FILES = [
  { name: "llms.txt", note: "agent index", icon: FileText },
  { name: "schema-org.jsonld", note: "JSON-LD graph", icon: FileCode2 },
  { name: "robots-ai-patch.txt", note: "crawler allow-list", icon: FileText },
  { name: "AI_IDE_FIX_PROMPT.md", note: "repair prompt", icon: FileCode2 },
] as const;

function FixPackVisual() {
  return (
    <div className="font-mono text-[11px]">
      <p className="flex items-center gap-2 text-[#E6E9F5]">
        <FileArchive aria-hidden="true" className="h-4 w-4 shrink-0 text-[#A855F7]" />
        <span className="truncate">
          parsory-fix-pack-<span className="text-[#9BA3B3]">&lsaquo;domain&rsaquo;</span>.zip
        </span>
      </p>
      <ul className="mt-2 space-y-1.5 border-l border-white/[0.08] pl-3 ml-2">
        {FIX_PACK_FILES.map((file) => {
          const Icon = file.icon;
          return (
            <li key={file.name} className="flex items-center gap-2">
              <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#C79BFA]" />
              <span className="min-w-0 truncate text-[#E6E9F5]/85">{file.name}</span>
              <span className="ml-auto hidden shrink-0 text-[10px] text-[#9BA3B3]/70 xl:inline">{file.note}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ApiBadgeVisual() {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
        <span className="rounded-md border border-[#FF8A3D]/35 bg-[#FF8A3D]/10 px-1.5 py-0.5 font-bold text-[#FF8A3D]">
          POST
        </span>
        <span className="text-[#E6E9F5]/90">/api/v1/scan</span>
      </div>
      <pre className="overflow-hidden rounded-lg bg-white/[0.03] px-2.5 py-2 font-mono text-[10.5px] leading-relaxed text-[#9BA3B3]">
        <span className="text-[#C79BFA]">Authorization</span>: Bearer prs_live_…{"\n"}
        {"{ "}<span className="text-[#C79BFA]">&quot;url&quot;</span>: <span className="text-[#FFC48A]">&quot;https://…&quot;</span>{" }"}
      </pre>
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9BA3B3]/70">Live badge &middot; example.com</p>
        {/* Dynamic SVG from our own badge route — next/image would not optimize it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/api/badge/example.com"
          alt="Parsory agent-readiness badge for example.com"
          height={28}
          width={206}
          loading="lazy"
          className="mt-2 h-7 w-auto max-w-full"
        />
      </div>
    </div>
  );
}

export function ValueBento() {
  return (
    <section aria-labelledby="value-bento-heading" className="relative overflow-x-clip border-t border-white/[0.05]">
      <div className="mx-auto w-full max-w-7xl px-4 py-24 sm:px-6">
        <div className="max-w-2xl">
          <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.24em] text-[#FFB27A]">
            <span aria-hidden="true" className="h-px w-8 bg-gradient-to-r from-transparent to-[#FF8A3D]" />
            Built for teams that ship
          </p>
          <h2
            id="value-bento-heading"
            className="mt-3 font-display text-3xl font-bold tracking-[-0.03em] text-[#E6E9F5] sm:text-[2.6rem] sm:leading-[1.08]"
          >
            Deterministic signals. Shippable fixes. CI-native.
          </h2>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <BentoCard
            eyebrow="01 · Scoring"
            title="Deterministic 10-Check Engine"
            description="Every point of your 0–100 score comes from transparent, reproducible checks across raw HTTP, Playwright DOM, robots.txt and Schema.org."
            accent="#34D399"
            icon={<ShieldCheck aria-hidden="true" className="h-5 w-5" />}
            visual={<CheckEngineVisual />}
            footer={
              <>
                <span className="font-mono text-[#9BA3B3]">10 checks &middot; 100 pts</span>
                <span className="inline-flex items-center gap-1 text-[#34D399]">
                  <Check aria-hidden="true" className="h-3.5 w-3.5" />
                  Same input, same score
                </span>
              </>
            }
          />
          <BentoCard
            eyebrow="02 · Remediation"
            title="One-Click Fix-Pack ZIP"
            description="Download tailored manifests, structured data and crawler patches — plus a repair prompt your AI IDE can apply in minutes."
            accent="#A855F7"
            icon={<FileArchive aria-hidden="true" className="h-5 w-5" />}
            visual={<FixPackVisual />}
            footer={
              <>
                <span className="font-mono text-[#9BA3B3]">ZIP &middot; 4 files</span>
                <span className="text-[#C79BFA]">Generated per scan</span>
              </>
            }
          />
          <BentoCard
            eyebrow="03 · Automation"
            title="CI/CD API & Dynamic SVG Badges"
            description="Trigger scans from your pipeline with an API key and embed a live agent-readiness badge on your site or repo."
            accent="#FF8A3D"
            icon={<Terminal aria-hidden="true" className="h-5 w-5" />}
            visual={<ApiBadgeVisual />}
            className="sm:col-span-2 lg:col-span-1"
            footer={
              <>
                <span className="font-mono text-[#9BA3B3]">Bearer API keys</span>
                <Link
                  href="/api-docs"
                  className="group/link inline-flex items-center gap-1 rounded text-[#FFB27A] outline-none hover:text-[#FF8A3D] focus-visible:ring-2 focus-visible:ring-[#A855F7]/70"
                >
                  Explore API Docs
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 transition-transform duration-300 group-hover/link:translate-x-0.5" />
                </Link>
              </>
            }
          />
        </div>
      </div>
    </section>
  );
}
