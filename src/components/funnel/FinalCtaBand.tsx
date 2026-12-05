import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { InlineScanForm } from "./InlineScanForm";

const LINK_CLASS =
  "group inline-flex min-h-11 items-center gap-1.5 rounded-md text-[14px] font-medium text-[#9BA3B3] outline-none transition-colors duration-150 hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80";

/** Quiet, high-impact closing band with a working compiler input — no scroll back to the hero. */
export function FinalCtaBand() {
  return (
    <section aria-labelledby="final-cta-heading" className="relative border-t border-white/[0.07] bg-[#06060A]">
      <div className="mx-auto w-full max-w-3xl px-4 py-28 text-center sm:px-6 lg:py-36">
        <h2
          id="final-cta-heading"
          className="text-balance font-display text-[2.25rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#F5F6FA] sm:text-5xl lg:text-[3.5rem]"
        >
          Compile your Headless Surface in seconds.
        </h2>
        <p className="mx-auto mt-6 max-w-xl text-pretty text-[16px] leading-relaxed text-[#9BA3B3] sm:text-[17px]">
          Free, no login: see exactly what agents miss today. When you ship, Parsory hosts your{" "}
          <code className="font-mono text-[0.92em] text-[#C9CEDB]">/llms.txt</code>, MCP Server Card and a live MCP endpoint
          beside your untouched storefront.
        </p>

        <div className="mx-auto mt-10 max-w-[40rem]">
          <InlineScanForm />
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-7 gap-y-1">
          <Link href="/pricing" className={LINK_CLASS}>
            Hosted surfaces on Pro &middot; 18.95 €/month
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
          <Link href="/api-docs" className={LINK_CLASS}>
            API &amp; Remote MCP docs
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
