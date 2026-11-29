"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowRight, LayoutDashboard, LogIn, LogOut } from "lucide-react";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";
import { useAuthModal } from "@/hooks/useAuthModal";
import { cn } from "@/lib/utils/cn";

type NavKey = "scanner" | "history" | "projects" | "api";

const NAV_ITEMS: ReadonlyArray<{ key: NavKey; label: string; href: string }> = [
  { key: "scanner", label: "Scanner", href: "/" },
  { key: "history", label: "History", href: "/dashboard?tab=history" },
  { key: "projects", label: "Projects", href: "/dashboard?tab=projects" },
  { key: "api", label: "API", href: "/api-docs" },
];

const MOBILE_DRAWER_ID = "parsory-mobile-nav";

/**
 * Maps the current route (+ dashboard `?tab=`) to the highlighted nav item.
 * `/dashboard` without a tab is the Projects view (DashboardClient default).
 */
function resolveActiveNav(pathname: string, tab: string | null): NavKey | null {
  if (
    pathname === "/" ||
    pathname.startsWith("/scan/") ||
    pathname.startsWith("/domain/") ||
    pathname.startsWith("/report/")
  ) {
    return "scanner";
  }
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    if (tab === "history") return "history";
    if (tab === "api-keys") return "api";
    return "projects";
  }
  if (pathname.startsWith("/api-docs")) return "api";
  return null;
}

interface NavLinksProps {
  pathname: string;
  tab: string | null;
  variant: "pill" | "drawer";
  onNavigate?: () => void;
}

function NavLinks({ pathname, tab, variant, onNavigate }: NavLinksProps) {
  const active = resolveActiveNav(pathname, tab);

  return NAV_ITEMS.map((item) => {
    const isActive = item.key === active;

    if (variant === "drawer") {
      return (
        <Link
          key={item.key}
          href={item.href}
          onClick={onNavigate}
          aria-current={isActive ? "page" : undefined}
          className={cn(
            "group flex items-center justify-between rounded-xl border px-4 py-3 text-[15px] font-medium transition-colors duration-200",
            isActive
              ? "border-[#6A5CFF]/45 bg-[linear-gradient(135deg,rgba(106,92,255,0.24),rgba(168,85,247,0.14))] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
              : "border-transparent text-[#9BA3B3] hover:bg-white/[0.04] hover:text-[#E6E9F5]",
          )}
        >
          <span>{item.label}</span>
          {isActive ? (
            <span className="h-2 w-2 rounded-full bg-[#A855F7] shadow-[0_0_10px_2px_rgba(168,85,247,0.7)]" />
          ) : (
            <ArrowRight className="h-4 w-4 -translate-x-1 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-60" />
          )}
        </Link>
      );
    }

    return (
      <Link
        key={item.key}
        href={item.href}
        onClick={onNavigate}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "relative rounded-full px-4 py-1.5 text-sm font-medium outline-none transition-all duration-300 focus-visible:ring-2 focus-visible:ring-[#A855F7]/70",
          isActive
            ? "bg-[linear-gradient(135deg,#6A5CFF_0%,#8B5CF6_55%,#A855F7_100%)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_0_0_1px_rgba(168,85,247,0.35),0_6px_22px_-6px_rgba(106,92,255,0.85),0_0_32px_-10px_rgba(168,85,247,0.8)]"
            : "text-[#9BA3B3] hover:bg-white/[0.05] hover:text-[#E6E9F5]",
        )}
      >
        {item.label}
      </Link>
    );
  });
}

function SearchAwareNavLinks(props: Omit<NavLinksProps, "tab">) {
  const searchParams = useSearchParams();
  return <NavLinks {...props} tab={searchParams.get("tab")} />;
}

/**
 * `useSearchParams()` must sit under a Suspense boundary so the rest of the
 * navbar can prerender. The fallback resolves the active item from the
 * pathname alone, so there is no flash of an un-highlighted pill.
 */
function ResolvedNavLinks(props: Omit<NavLinksProps, "tab">) {
  return (
    <Suspense fallback={<NavLinks {...props} tab={null} />}>
      <SearchAwareNavLinks {...props} />
    </Suspense>
  );
}

function AvatarTile({ size = 32 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/ui/avatar.svg"
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className="block shrink-0 rounded-[28%] shadow-[0_4px_14px_-4px_rgba(168,85,247,0.6)]"
      style={{ width: size, height: size }}
    />
  );
}

export function TopNavbar() {
  const pathname = usePathname();
  const { user, isLoading, openAuthModal, logout } = useAuthModal();

  // The drawer remembers which route it was opened on, so any navigation
  // closes it implicitly (no setState-in-effect needed).
  const [openedOnPath, setOpenedOnPath] = useState<string | null>(null);
  const isDrawerOpen = openedOnPath !== null && openedOnPath === pathname;
  const toggleRef = useRef<HTMLButtonElement>(null);

  const closeDrawer = () => setOpenedOnPath(null);
  const toggleDrawer = () => setOpenedOnPath(isDrawerOpen ? null : pathname);

  useEffect(() => {
    if (!isDrawerOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenedOnPath(null);
        toggleRef.current?.focus();
      }
    };
    const desktopQuery = window.matchMedia("(min-width: 768px)");
    const onBreakpoint = (event: MediaQueryListEvent) => {
      if (event.matches) setOpenedOnPath(null);
    };

    window.addEventListener("keydown", onKeyDown);
    desktopQuery.addEventListener("change", onBreakpoint);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      desktopQuery.removeEventListener("change", onBreakpoint);
    };
  }, [isDrawerOpen]);

  return (
    <header className="sticky top-0 z-50 flex h-[4.5rem] items-center px-3 sm:px-5">
      {/* Floating obsidian glass bar */}
      <div className="parsory-glass parsory-specular relative mx-auto flex h-14 w-full max-w-7xl items-center justify-between rounded-2xl pl-3.5 pr-2 sm:pl-5 sm:pr-2.5">
        <Link
          href="/"
          aria-label="Parsory — Home"
          className="relative z-10 -ml-1 flex items-center rounded-lg px-1 py-1 outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7]/70"
        >
          <ParsoryRibbonLogo size={30} showWordmark />
        </Link>

        {/* Centered floating navigation pill (md+) */}
        <nav
          aria-label="Primary"
          className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-0.5 rounded-full border border-white/[0.07] bg-[rgba(11,11,18,0.55)] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),inset_0_-1px_0_rgba(0,0,0,0.4)] md:flex"
        >
          <ResolvedNavLinks pathname={pathname} variant="pill" />
        </nav>

        <div className="relative z-10 flex items-center gap-2">
          {/* Desktop auth controls */}
          <div className="hidden items-center gap-2 md:flex">
            {isLoading ? (
              <div
                aria-hidden="true"
                className="h-10 w-28 animate-pulse rounded-xl border border-white/[0.06] bg-white/[0.04]"
              />
            ) : user ? (
              <>
                <Link
                  href="/dashboard"
                  title={user.email}
                  className="group flex h-10 items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] pl-1 pr-1 text-sm font-medium text-[#E6E9F5] outline-none transition-colors hover:border-[#6A5CFF]/50 hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-[#A855F7]/70 lg:pr-3.5"
                >
                  <AvatarTile size={32} />
                  <span className="hidden max-w-[160px] truncate lg:inline">
                    {user.email}
                  </span>
                  <span className="sr-only lg:hidden">Open dashboard</span>
                </Link>
                <button
                  type="button"
                  onClick={() => void logout()}
                  title="Sign out"
                  aria-label="Sign out"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-[#9BA3B3] outline-none transition-colors hover:border-[#F43F5E]/50 hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#A855F7]/70"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal()}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-sm font-medium text-[#E6E9F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] outline-none transition-all hover:border-[#6A5CFF]/60 hover:bg-[#6A5CFF]/10 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_24px_-6px_rgba(106,92,255,0.6)] focus-visible:ring-2 focus-visible:ring-[#A855F7]/70"
              >
                <LogIn className="h-4 w-4 text-[#A855F7]" />
                <span>Sign In</span>
              </button>
            )}
          </div>

          {/* Mobile: avatar hint + animated hamburger */}
          {user && !isLoading && (
            <Link
              href="/dashboard"
              aria-label="Open dashboard"
              className="rounded-[10px] md:hidden"
            >
              <AvatarTile size={34} />
            </Link>
          )}
          <button
            ref={toggleRef}
            type="button"
            onClick={toggleDrawer}
            aria-expanded={isDrawerOpen}
            aria-controls={MOBILE_DRAWER_ID}
            aria-label={isDrawerOpen ? "Close navigation menu" : "Open navigation menu"}
            className={cn(
              "relative inline-flex h-10 w-10 items-center justify-center rounded-xl border outline-none transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-[#A855F7]/70 md:hidden",
              isDrawerOpen
                ? "border-[#6A5CFF]/50 bg-[#6A5CFF]/15 text-white"
                : "border-white/[0.1] bg-white/[0.04] text-[#E6E9F5]",
            )}
          >
            <span aria-hidden="true" className="relative block h-3.5 w-[18px]">
              <span
                className={cn(
                  "absolute left-0 top-0 h-[1.5px] w-full rounded-full bg-current transition-transform duration-300 ease-[cubic-bezier(0.65,0,0.35,1)]",
                  isDrawerOpen && "translate-y-[6.25px] rotate-45",
                )}
              />
              <span
                className={cn(
                  "absolute left-0 top-1/2 h-[1.5px] w-full -translate-y-1/2 rounded-full bg-current transition-all duration-200",
                  isDrawerOpen && "scale-x-0 opacity-0",
                )}
              />
              <span
                className={cn(
                  "absolute bottom-0 left-0 h-[1.5px] w-full rounded-full bg-current transition-transform duration-300 ease-[cubic-bezier(0.65,0,0.35,1)]",
                  isDrawerOpen && "-translate-y-[6.25px] -rotate-45",
                )}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Mobile drawer backdrop */}
      <div
        aria-hidden="true"
        onClick={closeDrawer}
        className={cn(
          "fixed inset-x-0 bottom-0 top-[4.5rem] -z-10 bg-[rgba(11,11,18,0.6)] backdrop-blur-[3px] transition-opacity duration-300 md:hidden",
          isDrawerOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      {/* Mobile obsidian glass drawer */}
      <div
        id={MOBILE_DRAWER_ID}
        inert={!isDrawerOpen}
        className={cn(
          "absolute inset-x-3 top-[calc(100%-0.25rem)] origin-top transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:inset-x-5 md:hidden",
          isDrawerOpen
            ? "translate-y-0 scale-100 opacity-100"
            : "pointer-events-none -translate-y-2 scale-[0.98] opacity-0",
        )}
      >
        <div className="parsory-glass-strong parsory-specular rounded-2xl p-2">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            <ResolvedNavLinks
              pathname={pathname}
              variant="drawer"
              onNavigate={closeDrawer}
            />
          </nav>

          <div className="parsory-hairline mx-2 my-2 opacity-50" />

          {isLoading ? (
            <div
              aria-hidden="true"
              className="h-12 animate-pulse rounded-xl bg-white/[0.04]"
            />
          ) : user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard"
                onClick={closeDrawer}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1.5 pr-3 text-sm font-medium text-[#E6E9F5] transition-colors hover:border-[#6A5CFF]/50"
              >
                <AvatarTile size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{user.email}</span>
                  <span className="flex items-center gap-1 text-xs text-[#9BA3B3]">
                    <LayoutDashboard className="h-3 w-3" />
                    Dashboard
                  </span>
                </span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  closeDrawer();
                  void logout();
                }}
                aria-label="Sign out"
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-[#9BA3B3] transition-colors hover:border-[#F43F5E]/50 hover:text-[#E6E9F5]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                closeDrawer();
                openAuthModal();
              }}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[linear-gradient(135deg,#6A5CFF,#A855F7)] text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_30px_-10px_rgba(106,92,255,0.8)] transition-transform active:scale-[0.99]"
            >
              <LogIn className="h-4 w-4" />
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
