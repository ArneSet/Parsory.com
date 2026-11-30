"use client";

import { useSearchParams } from "next/navigation";
import { ArrowRight, FolderKanban, History, KeyRound, PackageCheck } from "lucide-react";
import { PRIMARY_BUTTON } from "@/components/ui/buttons";
import { EYEBROW_CLASS } from "@/components/ui/panel";
import { useAuthModal } from "@/hooks/useAuthModal";
import { cn } from "@/lib/utils/cn";
import { DashboardWorkspace } from "./DashboardWorkspace";

const WORKSPACE_FEATURES = [
  { label: "Monitored domains", detail: "Weekly rescans and score alerts", Icon: FolderKanban },
  { label: "Scan history", detail: "Every report, filterable by domain", Icon: History },
  { label: "Fix-Pack ZIPs", detail: "Re-download repair files any time", Icon: PackageCheck },
  { label: "API keys", detail: "Gate releases from CI/CD", Icon: KeyRound },
] as const;

/** Copy tailored to the tab a visitor was heading for (?tab=…). */
const GATE_COPY: Record<string, { title: string; body: string; reason: string }> = {
  history: {
    title: "Sign in to see your scan history",
    body: "Every report you run lands here, including the anonymous scans from this browser.",
    reason: "Sign in with a 6-digit code to open your scan history.",
  },
  "api-keys": {
    title: "Sign in to manage API keys",
    body: "Create prs_live_ keys to queue scans from CI/CD and gate releases on agent readability.",
    reason: "Sign in with a 6-digit code to manage your API keys.",
  },
  projects: {
    title: "Sign in to your workspace",
    // U+2011 non-breaking hyphens: no line ever ends on "re-" or "Fix-".
    body: "Monitor domains weekly, revisit every report and re‑download Fix‑Packs, all behind a passwordless email code.",
    reason: "Sign in with a 6-digit code to open your workspace.",
  },
};

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard" className="mx-auto w-full max-w-7xl px-4 pb-20 pt-8 sm:px-6 sm:pt-10">
      <div className="h-3 w-24 rounded bg-white/[0.06]" />
      <div className="mt-3 h-7 w-72 max-w-full rounded-md bg-white/[0.06]" />
      <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.06] lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-24 bg-[#101018]" />
        ))}
      </div>
    </div>
  );
}

function SignInGate({ tab, onSignIn }: { tab: string | null; onSignIn: (reason: string) => void }) {
  const copy = GATE_COPY[tab ?? "projects"] ?? GATE_COPY.projects;
  if (!copy) return null;

  return (
    <div className="mx-auto w-full max-w-lg px-4 pb-24 pt-14 sm:px-6 sm:pt-24">
      <section aria-labelledby="dashboard-signin-title" className="rounded-2xl border border-white/[0.07] bg-[#101018]">
        <div className="px-6 pb-6 pt-7 sm:px-8 sm:pt-8">
          <p className={EYEBROW_CLASS}>Workspace</p>
          <h1
            id="dashboard-signin-title"
            className="mt-2 text-balance font-display text-2xl font-semibold tracking-[-0.02em] text-[#F3F4F8]"
          >
            {copy.title}
          </h1>
          <p className="mt-2 text-pretty text-sm leading-relaxed text-[#9BA3B3]">{copy.body}</p>
          <button
            type="button"
            onClick={() => onSignIn(copy.reason)}
            className={cn(PRIMARY_BUTTON, "mt-6 h-11 w-full px-5 text-sm")}
          >
            Continue with email code
            <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
          </button>
          <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D8597]">
            No password &middot; anonymous scans link automatically
          </p>
        </div>
        <ul className="grid gap-px border-t border-white/[0.06] bg-white/[0.06] sm:grid-cols-2">
          {WORKSPACE_FEATURES.map(({ label, detail, Icon }) => (
            <li key={label} className="flex min-w-0 items-start gap-3 bg-[#101018] px-6 py-4 sm:px-5">
              <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#7D8597]" />
              <span className="min-w-0">
                <span className="block text-[13px] font-medium text-[#E6E9F5]">{label}</span>
                <span className="block text-xs text-[#9BA3B3]">{detail}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function DashboardClient({ publicOrigin }: { publicOrigin: string }) {
  const searchParams = useSearchParams();
  const { user, isLoading, openAuthModal } = useAuthModal();

  if (isLoading) return <DashboardSkeleton />;
  if (!user) {
    return <SignInGate tab={searchParams.get("tab")} onSignIn={(reason) => openAuthModal({ reason })} />;
  }
  // Keyed by user so switching accounts never shows the previous workspace.
  return <DashboardWorkspace key={user.id} user={user} publicOrigin={publicOrigin} />;
}
