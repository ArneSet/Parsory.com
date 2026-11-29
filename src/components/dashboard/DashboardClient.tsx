"use client";

import { ArrowRight, FolderKanban, History, KeyRound, PackageCheck } from "lucide-react";
import { PRIMARY_BUTTON, PRIMARY_BUTTON_SHINE } from "@/components/ui/buttons";
import { EYEBROW_CLASS, PANEL_CLASS } from "@/components/ui/panel";
import { useAuthModal } from "@/hooks/useAuthModal";
import { cn } from "@/lib/utils/cn";
import { DashboardWorkspace } from "./DashboardWorkspace";

const WORKSPACE_FEATURES = [
  { label: "Monitored domains", Icon: FolderKanban },
  { label: "Full scan history", Icon: History },
  { label: "Fix-Pack ZIP downloads", Icon: PackageCheck },
  { label: "Self-serve API keys", Icon: KeyRound },
] as const;

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard" className="mx-auto w-full max-w-7xl px-4 pb-20 pt-8 sm:px-6 sm:pt-10">
      <div className="h-4 w-40 animate-pulse rounded bg-white/[0.06] motion-reduce:animate-none" />
      <div className="mt-3 h-8 w-72 max-w-full animate-pulse rounded-lg bg-white/[0.06] motion-reduce:animate-none" />
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-[7.5rem] animate-pulse rounded-3xl bg-[#131320] motion-reduce:animate-none" />
        ))}
      </div>
      <div className="mt-6 h-12 animate-pulse rounded-2xl bg-[#131320] motion-reduce:animate-none" />
      <div className="mt-4 h-64 animate-pulse rounded-3xl bg-[#131320] motion-reduce:animate-none" />
    </div>
  );
}

function SignInGate({ onSignIn }: { onSignIn: () => void }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-20 pt-12 sm:px-6 sm:pt-20">
      <section
        aria-labelledby="dashboard-signin-title"
        className={cn(PANEL_CLASS, "isolate rounded-[2rem] px-6 pb-9 pt-10 text-center sm:px-12 sm:pt-12")}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
          <div className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_0%,rgba(106,92,255,0.3),transparent_70%),radial-gradient(45%_45%_at_10%_100%,rgba(255,138,61,0.12),transparent_70%)]" />
          <div className="parsory-mesh-grid absolute inset-0 opacity-70" />
          <div className="parsory-noise absolute inset-0" />
        </div>
        <div aria-hidden="true" className="parsory-hairline absolute inset-x-12 top-0" />

        <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-[linear-gradient(160deg,rgba(106,92,255,0.25),rgba(11,11,18,0.95))] shadow-[0_0_40px_-10px_rgba(106,92,255,0.9),inset_0_1px_0_rgba(255,255,255,0.1)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logos/ribbon.svg" alt="" aria-hidden="true" width={34} height={36} className="h-9 w-auto" />
        </div>

        <p className={cn(EYEBROW_CLASS, "mt-6 text-[#C4A1FF]")}>Workspace dashboard</p>
        <h1
          id="dashboard-signin-title"
          className="mt-3 font-display text-2xl font-bold tracking-[-0.03em] text-[#E6E9F5] sm:text-[2rem]"
        >
          Sign in to your Parsory workspace
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#9BA3B3]">
          Monitor domains weekly, revisit every report, re-download Fix-Pack ZIPs and manage API keys,
          all behind a passwordless 6-digit email code.
        </p>

        <ul className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-2 text-left">
          {WORKSPACE_FEATURES.map(({ label, Icon }) => (
            <li
              key={label}
              className="flex min-w-0 items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0B0B12]/60 px-3 py-2 text-xs text-[#C9CEDB]"
            >
              <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#A9A1FF]" />
              <span className="min-w-0 truncate">{label}</span>
            </li>
          ))}
        </ul>

        <button type="button" onClick={onSignIn} className={cn(PRIMARY_BUTTON, "mt-8 h-12 px-6 text-[15px]")}>
          <span aria-hidden="true" className={PRIMARY_BUTTON_SHINE} />
          <span className="relative">Sign in with 6-digit code</span>
          <ArrowRight aria-hidden="true" className="relative h-4 w-4 transition-transform duration-300 group-hover/btn:translate-x-0.5" />
        </button>
        <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-[#9BA3B3]">
          No password &middot; anonymous scans link automatically
        </p>
      </section>
    </div>
  );
}

export function DashboardClient() {
  const { user, isLoading, openAuthModal } = useAuthModal();

  if (isLoading) return <DashboardSkeleton />;
  if (!user) return <SignInGate onSignIn={() => openAuthModal()} />;
  // Keyed by user so switching accounts never shows the previous workspace.
  return <DashboardWorkspace key={user.id} user={user} />;
}
