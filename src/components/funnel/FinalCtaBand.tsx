import Link from "next/link";
import { ArrowRight, Terminal } from "lucide-react";
import { ScanFocusButton } from "@/components/scanner/ScanFocusButton";

/** Closing high-intent band: one primary action back to the hero scanner. */
export function FinalCtaBand() {
  return (
    <section aria-labelledby="final-cta-heading" className="relative overflow-x-clip px-4 pb-24 pt-8 sm:px-6">
      <div className="parsory-specular relative isolate mx-auto w-full max-w-7xl rounded-[2rem] border border-white/[0.08] bg-[#0E0D1A] px-6 py-16 text-center shadow-[0_40px_120px_-48px_rgba(106,92,255,0.6)] sm:px-12 sm:py-20">
        {/* Decorative layers clip here, not on the band, so the specular rim survives. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
          <div className="absolute inset-0 bg-[radial-gradient(60%_80%_at_12%_0%,rgba(106,92,255,0.34),transparent_65%),radial-gradient(50%_70%_at_92%_100%,rgba(255,138,61,0.24),transparent_65%),radial-gradient(40%_50%_at_50%_50%,rgba(168,85,247,0.14),transparent_70%)]" />
          <div className="parsory-mesh-grid absolute inset-0 opacity-60" />
          <div className="parsory-noise absolute inset-0" />
        </div>
        <div aria-hidden="true" className="parsory-hairline absolute inset-x-10 top-0" />

        <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
          <span
            aria-hidden="true"
            className="parsory-breathe absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(168,85,247,0.55),rgba(255,138,61,0.18)_55%,transparent_72%)] blur-md"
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

        <h2
          id="final-cta-heading"
          className="mx-auto mt-7 max-w-3xl font-display text-3xl font-bold leading-[1.08] tracking-[-0.035em] text-[#E6E9F5] sm:text-5xl"
        >
          Make your website legible to <span className="parsory-gradient-sheen">every AI agent.</span>
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-[15px] leading-relaxed text-[#9BA3B3] sm:text-base">
          Run a free deterministic scan &mdash; no login, no install. Get your score, your blind
          spots and a Fix-Pack your team can ship today.
        </p>

        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <ScanFocusButton className="group relative inline-flex h-12 items-center justify-center gap-2 overflow-hidden rounded-2xl border border-white/20 bg-[linear-gradient(135deg,#5546FF_0%,#6A5CFF_34%,#8B5CF6_68%,#A855F7_100%)] px-6 text-[15px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_12px_34px_-10px_rgba(106,92,255,0.95),0_0_48px_-14px_rgba(168,85,247,0.95)] outline-none transition-[filter,box-shadow] duration-300 hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0E0D1A]">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -translate-x-full bg-[linear-gradient(100deg,transparent_30%,rgba(255,255,255,0.26)_50%,transparent_70%)] transition-transform duration-700 ease-out group-hover:translate-x-full"
            />
            <span className="relative">Scan Your Website Free</span>
            <ArrowRight aria-hidden="true" className="relative h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
          </ScanFocusButton>
          <Link
            href="/api-docs"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-6 text-[15px] font-semibold text-[#E6E9F5] outline-none transition-colors duration-300 hover:border-white/20 hover:bg-white/[0.07] focus-visible:ring-2 focus-visible:ring-[#A855F7]/70"
          >
            <Terminal aria-hidden="true" className="h-4 w-4 text-[#FFB27A]" />
            View Developer API
          </Link>
        </div>

        <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.2em] text-[#9BA3B3]/70">
          Audits GPTBot &middot; ClaudeBot &middot; PerplexityBot &middot; Google-Extended
        </p>
      </div>
    </section>
  );
}
