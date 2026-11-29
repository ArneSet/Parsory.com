import type { ReactNode } from "react";
import Link from "next/link";
import { EYEBROW_CLASS, PANEL_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";

const LEGAL_LINKS = [
  { key: "imprint", label: "Imprint", href: "/imprint" },
  { key: "privacy", label: "Privacy Policy", href: "/privacy" },
  { key: "terms", label: "Terms of Service", href: "/terms" },
] as const;

type LegalKey = (typeof LEGAL_LINKS)[number]["key"];

/** Obsidian surface shell shared by the imprint, privacy and terms pages. */
export function LegalPage({ current, title, children }: { current: LegalKey; title: string; children: ReactNode }) {
  return (
    <div className="relative isolate">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-80 [mask-image:linear-gradient(to_bottom,#000_20%,transparent)]"
      >
        <div className="parsory-atmosphere absolute inset-0 opacity-50" />
        <div className="parsory-mesh-grid absolute inset-0 opacity-40" />
      </div>

      <div className="mx-auto w-full max-w-3xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16">
        <p className={cn(EYEBROW_CLASS, "text-[#C4A1FF]")}>Legal</p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.03em] text-[#E6E9F5] sm:text-4xl">{title}</h1>

        <div
          className={cn(
            PANEL_CLASS,
            "mt-8 space-y-4 p-6 text-sm leading-relaxed text-[#9BA3B3] sm:p-8 [&_a]:text-[#C4A1FF] [&_a]:underline-offset-2 [&_a:hover]:underline [&_code]:font-mono [&_code]:text-[#E6E9F5]",
          )}
        >
          {children}
        </div>

        <nav aria-label="Legal pages" className="mt-6 flex flex-wrap gap-2">
          {LEGAL_LINKS.map((link) => {
            const active = link.key === current;
            return (
              <Link
                key={link.key}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#A855F7]/70",
                  active
                    ? "border-[#6A5CFF]/50 bg-[#6A5CFF]/15 text-[#E6E9F5]"
                    : "border-white/[0.08] bg-white/[0.02] text-[#9BA3B3] hover:border-white/15 hover:text-[#E6E9F5]",
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
