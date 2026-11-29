"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, User } from "lucide-react";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";
import { useAuthModal } from "@/hooks/useAuthModal";
import { cn } from "@/lib/utils/cn";

const NAV_ITEMS = [
  { label: "Scanner", href: "/" },
  { label: "History", href: "/dashboard?tab=history" },
  { label: "Projects", href: "/dashboard?tab=projects" },
  { label: "API", href: "/api-docs" },
];

export function TopNavbar() {
  const pathname = usePathname();
  const { user, isLoading, openAuthModal, logout } = useAuthModal();

  return (
    <header className="sticky top-0 z-40 border-b border-[rgba(155,163,179,0.14)] bg-[rgba(11,11,18,0.86)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 focus:outline-none"
          aria-label="Parsory Home"
        >
          <ParsoryRibbonLogo size={30} showWordmark />
        </Link>

        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-1 rounded-full border border-[rgba(155,163,179,0.14)] bg-[#131320] p-1 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/" || pathname.startsWith("/scan") || pathname.startsWith("/domain") || pathname.startsWith("/report")
                : item.href.startsWith("/dashboard")
                  ? pathname.startsWith("/dashboard") && item.label === "Projects"
                  : pathname.startsWith(item.href);

            return (
              <Link
                key={item.label}
                href={item.href}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-[#6A5CFF] text-white shadow-sm"
                    : "text-[#9BA3B3] hover:text-[#E6E9F5]",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          {isLoading ? (
            <div className="h-9 w-24 animate-pulse rounded-lg bg-[#1A1A2E]" />
          ) : user ? (
            <>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg border border-[rgba(155,163,179,0.18)] bg-[#131320] px-3 py-1.5 text-sm font-medium text-[#E6E9F5] transition-colors hover:border-[#6A5CFF]/60 hover:bg-[#1A1A2E]"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#6A5CFF]/20 text-xs font-semibold text-[#A855F7]">
                  <User className="h-3.5 w-3.5" />
                </span>
                <span className="hidden max-w-[140px] truncate sm:inline">
                  {user.email}
                </span>
                <span className="sm:hidden">Dashboard</span>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                title="Sign out"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[rgba(155,163,179,0.14)] bg-[#131320] text-[#9BA3B3] transition-colors hover:border-[#F43F5E]/50 hover:text-[#E6E9F5]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="inline-flex items-center gap-2 rounded-lg border border-[rgba(155,163,179,0.2)] bg-[#131320] px-4 py-2 text-sm font-medium text-[#E6E9F5] transition-colors hover:border-[#6A5CFF] hover:bg-[#1A1A2E]"
            >
              <User className="h-4 w-4 text-[#9BA3B3]" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
