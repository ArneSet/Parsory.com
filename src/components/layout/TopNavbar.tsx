"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronDown, Lock, LogOut } from "lucide-react";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";
import { useAccessGate } from "@/hooks/useAccessGate";
import { useAuthModal } from "@/hooks/useAuthModal";
import { cn } from "@/lib/utils/cn";

type NavKey = "compiler" | "pricing" | "roadmap" | "index" | "api-docs" | "dashboard";
type WorkspaceTab = "projects" | "history" | "api-keys";

interface NavItem {
  key: NavKey;
  label: string;
  href: string;
  signedInOnly?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { key: "compiler", label: "Compiler", href: "/" },
  { key: "pricing", label: "Pricing", href: "/pricing" },
  { key: "roadmap", label: "Roadmap", href: "/roadmap" },
  { key: "index", label: "Public Index", href: "/#public-index" },
  { key: "api-docs", label: "API Docs", href: "/api-docs" },
  { key: "dashboard", label: "Dashboard", href: "/dashboard", signedInOnly: true },
];

const WORKSPACE_LINKS: ReadonlyArray<{ tab: WorkspaceTab; label: string; href: string }> = [
  { tab: "projects", label: "Projects", href: "/dashboard?tab=projects" },
  { tab: "history", label: "Scan History", href: "/dashboard?tab=history" },
  { tab: "api-keys", label: "API Keys", href: "/dashboard?tab=api-keys" },
];

const MOBILE_DRAWER_ID = "parsory-mobile-nav";
const ACCOUNT_MENU_ID = "parsory-account-menu";

/**
 * Route -> highlighted top-level item. The compiler owns the landing page and
 * every compiled report (/scan, /domain, /report). Every /dashboard tab
 * (including ?tab=api-keys) lights "Dashboard"; "API Docs" is reserved for
 * /api-docs. "Public Index" is an in-page anchor and never claims the active state.
 */
function resolveActiveNav(pathname: string): NavKey | null {
  if (
    pathname === "/" ||
    pathname.startsWith("/scan/") ||
    pathname.startsWith("/domain/") ||
    pathname.startsWith("/report/")
  ) {
    return "compiler";
  }
  if (pathname === "/pricing" || pathname.startsWith("/pricing/")) return "pricing";
  if (pathname === "/roadmap" || pathname.startsWith("/roadmap/")) return "roadmap";
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) return "dashboard";
  if (pathname === "/api-docs" || pathname.startsWith("/api-docs/")) return "api-docs";
  return null;
}

/** `/dashboard` without a tab renders the Projects view (DashboardWorkspace default). */
function resolveWorkspaceTab(pathname: string, tab: string | null): WorkspaceTab | null {
  if (pathname !== "/dashboard") return null;
  if (tab === "history" || tab === "api-keys") return tab;
  return "projects";
}

function AvatarTile({ size = 28 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/ui/avatar.svg"
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className="block shrink-0 rounded-[28%]"
      style={{ width: size, height: size }}
    />
  );
}

/* -------------------------------------------------------------------------- */
/* Workspace links (need ?tab=, so they live under a Suspense boundary)       */
/* -------------------------------------------------------------------------- */

interface WorkspaceLinksProps {
  pathname: string;
  variant: "menu" | "drawer";
  onNavigate?: () => void;
}

function WorkspaceLinkList({ pathname, tab, variant, onNavigate }: WorkspaceLinksProps & { tab: string | null }) {
  const active = resolveWorkspaceTab(pathname, tab);
  return WORKSPACE_LINKS.map((link) => {
    const isActive = link.tab === active;
    return (
      <Link
        key={link.tab}
        href={link.href}
        onClick={onNavigate}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "flex items-center justify-between rounded-lg px-3 text-[13px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80",
          variant === "menu" ? "h-9" : "min-h-11",
          isActive
            ? "bg-white/[0.07] text-[#F5F6FA]"
            : "text-[#9BA3B3] hover:bg-white/[0.04] hover:text-[#E6E9F5]",
        )}
      >
        {link.label}
        {isActive && <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#F5F6FA]" />}
      </Link>
    );
  });
}

function SearchAwareWorkspaceLinks(props: WorkspaceLinksProps) {
  const searchParams = useSearchParams();
  return <WorkspaceLinkList {...props} tab={searchParams.get("tab")} />;
}

/**
 * `useSearchParams()` must sit under Suspense so the rest of the navbar can
 * prerender; the fallback resolves the tab from the pathname alone.
 */
function WorkspaceLinks(props: WorkspaceLinksProps) {
  return (
    <Suspense fallback={<WorkspaceLinkList {...props} tab={null} />}>
      <SearchAwareWorkspaceLinks {...props} />
    </Suspense>
  );
}

/* -------------------------------------------------------------------------- */
/* Desktop account menu (disclosure pattern)                                  */
/* -------------------------------------------------------------------------- */

function AccountMenu({
  email,
  pathname,
  onSignOut,
}: {
  email: string;
  pathname: string;
  onSignOut: () => void;
}) {
  // Like the drawer, the menu remembers the route it opened on, so any
  // navigation closes it without a setState-in-effect.
  const [openedOnPath, setOpenedOnPath] = useState<string | null>(null);
  const isOpen = openedOnPath !== null && openedOnPath === pathname;
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpenedOnPath(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenedOnPath(null);
        buttonRef.current?.focus();
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpenedOnPath(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, [isOpen]);

  const close = () => setOpenedOnPath(null);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpenedOnPath(isOpen ? null : pathname)}
        aria-expanded={isOpen}
        aria-controls={ACCOUNT_MENU_ID}
        className={cn(
          "flex h-9 items-center gap-2 rounded-lg border pl-1 pr-2 text-[13px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80",
          isOpen
            ? "border-white/[0.14] bg-white/[0.06] text-[#F5F6FA]"
            : "border-white/[0.08] text-[#C9CEDB] hover:border-white/[0.14] hover:text-[#F5F6FA]",
        )}
      >
        <AvatarTile size={26} />
        <span className="hidden max-w-[11rem] truncate lg:inline">{email}</span>
        <span className="sr-only lg:hidden">Account menu</span>
        <ChevronDown
          aria-hidden="true"
          className={cn("h-3.5 w-3.5 text-[#9BA3B3] transition-transform duration-200", isOpen && "rotate-180")}
        />
      </button>

      <div
        id={ACCOUNT_MENU_ID}
        inert={!isOpen}
        className={cn(
          "absolute right-0 top-[calc(100%+0.5rem)] w-64 origin-top-right rounded-xl border border-white/[0.08] bg-[#101018] p-1.5 shadow-[0_18px_44px_-16px_rgba(0,0,0,0.85)] transition-[opacity,transform] duration-150 ease-out",
          isOpen ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-1 opacity-0",
        )}
      >
        <p className="truncate px-3 pb-2 pt-1.5 text-xs text-[#7D8597]" title={email}>
          {email}
        </p>
        <nav aria-label="Workspace" className="flex flex-col gap-0.5 border-t border-white/[0.06] pt-1.5">
          <WorkspaceLinks pathname={pathname} variant="menu" onNavigate={close} />
        </nav>
        <div className="mt-1.5 border-t border-white/[0.06] pt-1.5">
          <button
            type="button"
            onClick={() => {
              close();
              onSignOut();
            }}
            className="flex h-9 w-full items-center gap-2 rounded-lg px-3 text-left text-[13px] font-medium text-[#9BA3B3] outline-none transition-colors duration-150 hover:bg-white/[0.04] hover:text-[#FB7185] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
          >
            <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Navbar                                                                     */
/* -------------------------------------------------------------------------- */

/** Fades the account controls in when a session resolves after first paint. */
const SESSION_SWAP_IN = "animate-[parsory-fade-in_220ms_ease-out] motion-reduce:animate-none";

export function TopNavbar() {
  const pathname = usePathname();
  // First paint always shows a crisp "Sign in" (no skeleton pill); a session
  // that resolves afterwards swaps in the account controls.
  const { user, openAuthModal, logout } = useAuthModal();
  const { isLocked, openAccessGateModal } = useAccessGate();
  const active = resolveActiveNav(pathname);
  const items = NAV_ITEMS.filter((item) => !item.signedInOnly || Boolean(user));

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

  if (pathname === "/access") {
    return null;
  }

  return (
    <header className="sticky top-0 z-50 h-14">
      {/*
        Blur lives on its own layer: backdrop-filter on the header itself would
        make it the containing block for the drawer's fixed backdrop. Disabled
        on mobile so iOS WebKit never reads back and blurs the live WebGL canvas
        on every frame.
      */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 border-b border-white/[0.06] bg-[#06060A]/[0.96] md:bg-[#06060A]/[0.82] md:backdrop-blur-md"
      />
      <div className="mx-auto flex h-full w-full max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Link
          href="/"
          aria-label="Parsory — Home"
          className="-ml-1 flex min-h-11 shrink-0 items-center rounded-md px-1 outline-none focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
        >
          <ParsoryRibbonLogo size={26} showWordmark />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-0.5 md:flex">
          {items.map((item) => {
            const isActive = item.key === active;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 items-center rounded-md px-3 text-[13px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80",
                  isActive
                    ? "bg-white/[0.07] text-[#F5F6FA]"
                    : "text-[#9BA3B3] hover:bg-white/[0.04] hover:text-[#E6E9F5]",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {/* Desktop auth controls */}
          <div className="hidden items-center gap-2 md:flex">
            {isLocked && (
              <button
                type="button"
                onClick={() => openAccessGateModal()}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#6A5CFF]/35 bg-[#6A5CFF]/10 px-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#C4BDFF] outline-none transition-colors duration-150 hover:border-[#6A5CFF]/60 hover:bg-[#6A5CFF]/15 hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
              >
                <Lock aria-hidden="true" className="h-3 w-3" />
                Private Preview
              </button>
            )}
            {user ? (
              <div className={SESSION_SWAP_IN}>
                <AccountMenu email={user.email} pathname={pathname} onSignOut={() => void logout()} />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal()}
                className="inline-flex h-9 items-center rounded-lg border border-white/[0.1] px-3.5 text-[13px] font-medium text-[#E6E9F5] outline-none transition-colors duration-150 hover:border-white/[0.2] hover:bg-white/[0.05] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
              >
                Sign in
              </button>
            )}
          </div>

          {/* Mobile hamburger */}
          <button
            ref={toggleRef}
            type="button"
            onClick={toggleDrawer}
            aria-expanded={isDrawerOpen}
            aria-controls={MOBILE_DRAWER_ID}
            aria-label={isDrawerOpen ? "Close navigation menu" : "Open navigation menu"}
            className={cn(
              "-mr-1.5 inline-flex h-11 w-11 items-center justify-center rounded-lg outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 md:hidden",
              isDrawerOpen ? "bg-white/[0.07] text-[#F5F6FA]" : "text-[#C9CEDB] hover:text-[#F5F6FA]",
            )}
          >
            <span aria-hidden="true" className="relative block h-3 w-[18px]">
              <span
                className={cn(
                  "absolute left-0 top-0 h-[1.5px] w-full rounded-full bg-current transition-transform duration-300 ease-[cubic-bezier(0.65,0,0.35,1)]",
                  isDrawerOpen && "translate-y-[5.25px] rotate-45",
                )}
              />
              <span
                className={cn(
                  "absolute bottom-0 left-0 h-[1.5px] w-full rounded-full bg-current transition-transform duration-300 ease-[cubic-bezier(0.65,0,0.35,1)]",
                  isDrawerOpen && "-translate-y-[5.25px] -rotate-45",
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
          "fixed inset-x-0 bottom-0 top-14 bg-[#06060A]/70 transition-opacity duration-200 md:hidden",
          isDrawerOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      {/* Mobile drawer: flush sheet under the bar */}
      <div
        id={MOBILE_DRAWER_ID}
        inert={!isDrawerOpen}
        className={cn(
          "absolute inset-x-0 top-full border-b border-white/[0.06] bg-[#06060A] transition-[opacity,transform] duration-200 ease-out md:hidden",
          isDrawerOpen ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-1 opacity-0",
        )}
      >
        <div className="mx-auto max-w-7xl px-4 pb-4 pt-2 sm:px-6">
          <nav aria-label="Mobile" className="flex flex-col gap-0.5">
            {items.map((item) => {
              const isActive = item.key === active;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={closeDrawer}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80",
                    isActive
                      ? "bg-white/[0.07] text-[#F5F6FA]"
                      : "text-[#9BA3B3] hover:bg-white/[0.04] hover:text-[#E6E9F5]",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-2 border-t border-white/[0.06] pt-2">
            {isLocked && (
              <button
                type="button"
                onClick={() => {
                  closeDrawer();
                  openAccessGateModal();
                }}
                className="mb-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#6A5CFF]/35 bg-[#6A5CFF]/10 font-mono text-xs font-medium uppercase tracking-[0.1em] text-[#C4BDFF] outline-none transition-colors duration-150 hover:border-[#6A5CFF]/60 hover:bg-[#6A5CFF]/15 hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
              >
                <Lock aria-hidden="true" className="h-3.5 w-3.5" />
                Unlock Private Preview
              </button>
            )}
            {user ? (
              <div className={SESSION_SWAP_IN}>
                <p className="flex min-h-11 items-center gap-2.5 truncate px-3 text-[13px] text-[#7D8597]">
                  <AvatarTile size={24} />
                  <span className="truncate">{user.email}</span>
                </p>
                <nav aria-label="Workspace (mobile)" className="flex flex-col gap-0.5">
                  <WorkspaceLinks pathname={pathname} variant="drawer" onNavigate={closeDrawer} />
                </nav>
                <button
                  type="button"
                  onClick={() => {
                    closeDrawer();
                    void logout();
                  }}
                  className="mt-0.5 flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-[15px] font-medium text-[#9BA3B3] outline-none transition-colors duration-150 hover:bg-white/[0.04] hover:text-[#FB7185] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
                >
                  <LogOut aria-hidden="true" className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  closeDrawer();
                  openAuthModal();
                }}
                className="flex min-h-11 w-full items-center justify-center rounded-lg border border-white/[0.1] text-[15px] font-medium text-[#E6E9F5] outline-none transition-colors duration-150 hover:border-white/[0.2] hover:bg-white/[0.05] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
