import Link from "next/link";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";

const FOOTER_LINKS = [
  { label: "Scanner", href: "/" },
  { label: "Public Index", href: "/#public-index" },
  { label: "API Docs", href: "/api-docs" },
  { label: "Imprint", href: "/imprint" },
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
] as const;

export function Footer() {
  return (
    <footer className="mt-auto border-t border-white/[0.06] bg-[#09090F]">
      <div className="mx-auto w-full max-w-7xl px-4 pb-8 pt-10 sm:px-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-2.5">
            <Link
              href="/"
              aria-label="Parsory — Home"
              className="flex min-h-11 w-fit items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
            >
              <ParsoryRibbonLogo size={22} showWordmark />
            </Link>
            <p className="text-[13px] text-[#7D8597]">The sensory layer for the agentic web.</p>
          </div>

          <nav aria-label="Footer">
            <ul className="grid grid-cols-3 gap-x-2 sm:flex sm:flex-wrap sm:items-center sm:gap-x-1">
              {FOOTER_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="flex min-h-11 items-center rounded-md px-2 text-[13px] text-[#9BA3B3] outline-none transition-colors duration-150 hover:text-[#F3F4F8] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-9"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-1.5 border-t border-white/[0.05] pt-5 text-[12px] text-[#7D8597] sm:flex-row sm:items-center sm:justify-between">
          <span>Parsory.com &mdash; An Orchspire Product</span>
          <span className="font-mono text-[11px] text-[#5F6678]">Perceive · Parse · Structure · Extract · Understand</span>
        </div>
      </div>
    </footer>
  );
}
