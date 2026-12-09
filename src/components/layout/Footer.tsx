"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GatedLink } from "@/components/access/GatedLink";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";
import { LEGAL_ENTITY } from "@/config/legal";

const PRODUCT_LINKS = [
  { label: "Compiler", href: "/" },
  { label: "Pricing", href: "/pricing" },
  { label: "Roadmap", href: "/roadmap" },
  { label: "API Docs", href: "/api-docs" },
  { label: "Support", href: "/support" },
  { label: "System Status", href: "/status" },
] as const;

const LEGAL_LINKS = [
  { label: "Impressum / Legal Notice", href: "/impressum" },
  { label: "Datenschutz / Privacy", href: "/datenschutz" },
  { label: "AGB / Terms", href: "/agb" },
  { label: "Widerruf / Withdrawal", href: "/widerruf" },
] as const;

export function Footer() {
  const pathname = usePathname();
  if (pathname === "/access") {
    return null;
  }

  return (
    <footer className="mt-auto border-t border-white/[0.07] bg-[#06060A]">
      <div className="mx-auto w-full max-w-7xl px-4 pb-8 pt-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-12 md:items-start">
          {/* Brand */}
          <div className="flex flex-col gap-2.5 md:col-span-4">
            <Link
              href="/"
              aria-label="Parsory — Home"
              className="flex min-h-11 w-fit items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
            >
              <ParsoryRibbonLogo size={22} showWordmark />
            </Link>
            <p className="max-w-xs text-[13px] leading-relaxed text-[#7D8597]">
              The sensory layer for the agentic web. Headless Surface Compiler &amp; Hosted MCP Layer.
            </p>
            <p className="font-mono text-[11px] text-[#5F6678]">
              {LEGAL_ENTITY.emailPrimary} &middot; Berlin, Germany
            </p>
          </div>

          {/* Product links */}
          <nav aria-label="Product" className="md:col-span-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5F6678]">
              Product
            </p>
            <ul className="mt-2.5 space-y-0.5">
              {PRODUCT_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-10 items-center rounded-md text-[13px] text-[#9BA3B3] outline-none transition-colors duration-150 hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-8"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Statutory Legal + § 312k BGB 1-Click Cancellation */}
          <nav aria-label="Legal & Compliance" className="md:col-span-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5F6678]">
              Legal &amp; Compliance (DE / EU)
            </p>
            <ul className="mt-2.5 grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
              {LEGAL_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-10 items-center rounded-md text-[13px] text-[#9BA3B3] outline-none transition-colors duration-150 hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-8"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            {/* Mandatory § 312k BGB 1-click Kündigungsbutton without login */}
            <div className="mt-4">
              <GatedLink
                href="/kuendigen"
                reason="Private Preview — verify your whitelisted email to open the cancellation form."
                className="inline-flex min-h-11 items-center rounded-lg border border-white/[0.12] bg-[#101018] px-3.5 text-[12.5px] font-medium text-[#E6E9F5] outline-none transition-colors duration-150 hover:border-white/[0.24] hover:bg-[#15151F] hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-9"
              >
                Verträge hier kündigen / Cancel Subscription
              </GatedLink>
            </div>
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-1.5 border-t border-white/[0.06] pt-5 text-[12px] text-[#7D8597] sm:flex-row sm:items-center sm:justify-between">
          <span>{LEGAL_ENTITY.productLine}</span>
          <span className="text-[#5F6678]">Perceive · Structure · Compile · Deploy · Ambient</span>
        </div>
      </div>
    </footer>
  );
}
