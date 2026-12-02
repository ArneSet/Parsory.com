import type { ReactNode } from "react";
import Link from "next/link";
import { EYEBROW_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";

const LEGAL_LINKS = [
  { key: "imprint", label: "Imprint", href: "/imprint" },
  { key: "privacy", label: "Privacy", href: "/privacy" },
  { key: "terms", label: "Terms", href: "/terms" },
] as const;

type LegalKey = (typeof LEGAL_LINKS)[number]["key"];

/**
 * Editorial shell for the imprint, privacy and terms pages: a hairline
 * underline switcher, a calm reading measure and plain prose on the canvas.
 */
export function LegalPage({ current, title, children }: { current: LegalKey; title: string; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-24 pt-12 sm:px-6 sm:pt-16">
      <nav aria-label="Legal pages" className="flex gap-1 border-b border-white/[0.07]">
        {LEGAL_LINKS.map((link) => {
          const active = link.key === current;
          return (
            <Link
              key={link.key}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-[13px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80 sm:min-h-10",
                active ? "border-[#F5F6FA] text-[#F5F6FA]" : "border-transparent text-[#8A93A5] hover:text-[#D5DAE8]",
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>

      <p className={cn(EYEBROW_CLASS, "mt-10")}>Legal</p>
      <h1 className="mt-2 font-display text-3xl font-semibold leading-[1.08] tracking-[-0.035em] text-[#F5F6FA] sm:text-[2.5rem]">{title}</h1>

      <div className="mt-8 space-y-5 text-[15px] leading-[1.75] text-[#B7BDCB] [&_a]:text-[#F5F6FA] [&_a]:underline [&_a]:decoration-white/25 [&_a]:underline-offset-2 [&_a:hover]:decoration-white/60 [&_code]:rounded [&_code]:border [&_code]:border-white/[0.08] [&_code]:px-1 [&_code]:font-mono [&_code]:text-[13px] [&_code]:text-[#E6E9F5] [&_strong]:font-semibold [&_strong]:text-[#F5F6FA]">
        {children}
      </div>
    </div>
  );
}
