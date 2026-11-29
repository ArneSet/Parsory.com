import Link from "next/link";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";

const FOOTER_LINKS = [
  { label: "API", href: "/api-docs" },
  { label: "Imprint", href: "/imprint" },
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
] as const;

export function Footer() {
  return (
    <footer className="relative mt-auto overflow-hidden bg-[#0B0B12]">
      {/* Obsidian glass top divider: gradient hairline + soft bloom */}
      <div aria-hidden="true" className="parsory-hairline absolute inset-x-0 top-0" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-24 w-[min(56rem,90%)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(106,92,255,0.16),rgba(168,85,247,0.06)_45%,transparent_70%)] blur-2xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 pb-8 pt-10 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-7 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col items-center gap-3 sm:items-start">
            <Link
              href="/"
              aria-label="Parsory — Home"
              className="flex items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7]/70"
            >
              <ParsoryRibbonLogo size={24} showWordmark />
            </Link>
            <p className="font-display text-sm font-medium tracking-tight text-[#9BA3B3]">
              Machine perception, made visible.
            </p>
          </div>

          <nav aria-label="Footer">
            <ul className="flex flex-wrap items-center justify-center gap-1 rounded-full border border-white/[0.06] bg-white/[0.02] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              {FOOTER_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="block rounded-full px-3.5 py-1.5 text-xs font-medium text-[#9BA3B3] outline-none transition-colors hover:bg-white/[0.05] hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#A855F7]/70"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-white/[0.05] pt-5 text-[11px] text-[#9BA3B3]/80 sm:flex-row">
          <span>Parsory.com &mdash; An Orchspire Product</span>
          <span className="font-mono tracking-wide text-[#9BA3B3]/55">
            Parse. Perceive. Understand.
          </span>
        </div>
      </div>
    </footer>
  );
}
