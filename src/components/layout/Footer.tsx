import Link from "next/link";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-[rgba(155,163,179,0.14)] bg-[#0B0B12]">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-[#9BA3B3] sm:flex-row sm:px-6">
        <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-4">
          <ParsoryRibbonLogo size={22} showWordmark wordmarkClassName="text-base" />
          <span className="hidden text-[rgba(155,163,179,0.3)] sm:inline">|</span>
          <span>Parsory.com &mdash; An Orchspire Product</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-5 text-xs">
          <Link href="/api-docs" className="transition-colors hover:text-[#E6E9F5]">
            API
          </Link>
          <Link href="/imprint" className="transition-colors hover:text-[#E6E9F5]">
            Imprint
          </Link>
          <Link href="/privacy" className="transition-colors hover:text-[#E6E9F5]">
            Privacy
          </Link>
          <Link href="/terms" className="transition-colors hover:text-[#E6E9F5]">
            Terms
          </Link>
        </div>
      </div>
    </footer>
  );
}
