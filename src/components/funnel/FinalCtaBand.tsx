import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { InlineScanForm } from "./InlineScanForm";

/** Quiet, high-impact closing band with a working scanner — no scroll back to the hero. */
export function FinalCtaBand() {
  return (
    <section aria-labelledby="final-cta-heading" className="relative border-t border-white/[0.07] bg-[#06060A]">
      <div className="mx-auto w-full max-w-3xl px-4 py-28 text-center sm:px-6 lg:py-36">
        <h2
          id="final-cta-heading"
          className="text-balance font-display text-[2.25rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#F5F6FA] sm:text-5xl lg:text-[3.5rem]"
        >
          Audit your domain in under five seconds.
        </h2>
        <p className="mx-auto mt-6 max-w-xl text-pretty text-[16px] leading-relaxed text-[#9BA3B3] sm:text-[17px]">
          Free, no login. Raw HTML against the hydrated DOM, crawler rules, JSON-LD and a Fix-Pack your team can
          ship today.
        </p>

        <div className="mx-auto mt-10 max-w-[40rem]">
          <InlineScanForm />
        </div>

        <Link
          href="/api-docs"
          className="group mt-6 inline-flex min-h-11 items-center gap-1.5 rounded-md text-[14px] font-medium text-[#9BA3B3] outline-none transition-colors duration-150 hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
        >
          Automate it with the API
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      </div>
    </section>
  );
}
