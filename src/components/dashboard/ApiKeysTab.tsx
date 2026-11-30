"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Check, KeyRound, LockKeyhole, ShieldOff } from "lucide-react";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { CopyButton } from "@/components/ui/CopyButton";
import { DANGER_BUTTON, GHOST_BUTTON, INPUT_FIELD, PRIMARY_BUTTON } from "@/components/ui/buttons";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { cn } from "@/lib/utils/cn";
import type { ApiKeySummary } from "@/types/scan";

/** curl example against the deployment's own origin (server-resolved). */
function usageSnippet(origin: string): string {
  return `curl -X POST ${origin.replace(/\/+$/, "")}/api/v1/scan \\
  -H "Authorization: Bearer $PARSORY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url": "https://example.com"}'`;
}

interface ApiKeysTabProps {
  apiKeys: ApiKeySummary[];
  loaded: boolean;
  /** Public origin for the usage snippet (server-resolved). */
  apiOrigin: string;
  revealedKey: string | null;
  onDismissRevealed: () => void;
  onCreate: (name: string) => Promise<boolean>;
  onRevoke: (key: ApiKeySummary) => Promise<void>;
}

function KeyRow({ apiKey, onRevoke }: { apiKey: ApiKeySummary; onRevoke: (key: ApiKeySummary) => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const revoked = Boolean(apiKey.revokedAt);

  const revoke = async () => {
    setRevoking(true);
    try {
      await onRevoke(apiKey);
    } finally {
      setRevoking(false);
      setConfirming(false);
    }
  };

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3.5">
      <div className="flex min-w-0 items-start gap-3">
        <span
          aria-hidden="true"
          className={cn(
            "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
            revoked ? "border-white/[0.08] text-[#7D8597]" : "border-white/[0.1] text-[#C9CEDB]",
          )}
        >
          {revoked ? <ShieldOff className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />}
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <span className={cn("truncate text-sm font-semibold", revoked ? "text-[#9BA3B3] line-through decoration-[#9BA3B3]/50" : "text-[#E6E9F5]")}>
              {apiKey.name}
            </span>
            <span
              className={cn(
                "rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em]",
                revoked ? "border-[#F43F5E]/30 text-[#FB7185]" : "border-[#34D399]/30 text-[#34D399]",
              )}
            >
              {revoked ? "Revoked" : "Active"}
            </span>
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-[#9BA3B3]">
            <span className="text-[#C9CEDB]">{apiKey.keyPrefix}&hellip;</span>
            <span aria-hidden="true">&middot;</span>
            <span>
              created <RelativeTime iso={apiKey.createdAt} />
            </span>
            <span aria-hidden="true">&middot;</span>
            {revoked ? (
              <span>
                revoked <RelativeTime iso={apiKey.revokedAt} />
              </span>
            ) : apiKey.lastUsedAt ? (
              <span>
                last used <RelativeTime iso={apiKey.lastUsedAt} />
              </span>
            ) : (
              <span>never used</span>
            )}
          </p>
        </div>
      </div>

      {!revoked &&
        (confirming ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#FB7185]">Revoke immediately?</span>
            <button type="button" disabled={revoking} onClick={() => void revoke()} className={cn(DANGER_BUTTON, "h-11 px-3 text-xs sm:h-8")}>
              {revoking ? "Revoking…" : "Revoke"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className={cn(GHOST_BUTTON, "h-11 px-3 text-xs sm:h-8")}>
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            aria-label={`Revoke API key ${apiKey.name}`}
            className={cn(GHOST_BUTTON, "h-11 px-3 text-xs hover:border-[#F43F5E]/40 hover:text-[#FB7185] sm:h-8")}
          >
            Revoke
          </button>
        ))}
    </li>
  );
}

export function ApiKeysTab({ apiKeys, loaded, apiOrigin, revealedKey, onDismissRevealed, onCreate, onRevoke }: ApiKeysTabProps) {
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const value = name.trim();
    if (value.length < 2) return;
    setCreating(true);
    const ok = await onCreate(value);
    setCreating(false);
    if (ok) setName("");
  };

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
        <form onSubmit={(event) => void handleSubmit(event)} className={cn(PANEL_CLASS, "p-5")}>
          <PanelHeader
            icon={<KeyRound className="h-4 w-4 text-[#9BA3B3]" />}
            title="Generate an API key"
            description="Name it after where it will live, e.g. CI pipeline or release monitor."
          />
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <label htmlFor="api-key-name" className="sr-only">
              Key name
            </label>
            <input
              id="api-key-name"
              type="text"
              value={name}
              maxLength={64}
              onChange={(event) => setName(event.target.value)}
              placeholder="CI pipeline"
              className={cn(INPUT_FIELD, "h-11 px-3.5")}
            />
            <button
              type="submit"
              disabled={creating || name.trim().length < 2}
              className={cn(PRIMARY_BUTTON, "h-11 shrink-0 px-5 text-sm")}
            >
              {creating ? "Generating…" : "Generate prs_live_ key"}
            </button>
          </div>
        </form>

        {revealedKey && (
          <section
            aria-labelledby="revealed-key-title"
            className="relative overflow-hidden rounded-2xl border border-[#34D399]/30 bg-[#101018] p-5"
          >
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#34D399]/30 text-[#34D399]"
              >
                <LockKeyhole className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#34D399]">One-time reveal</p>
                <h3 id="revealed-key-title" className="mt-1 text-sm font-semibold text-[#E6E9F5]">
                  Copy your new API key now. It will never be shown again.
                </h3>
              </div>
            </div>
            <div className="mt-4 flex flex-col gap-2 rounded-xl border border-white/[0.07] bg-[#0B0B12] p-3 sm:flex-row sm:items-center">
              <code className="min-w-0 flex-1 break-all font-mono text-[13px] text-[#E6E9F5]">{revealedKey}</code>
              <CopyButton text={revealedKey} label="Copy key" ariaLabel="Copy API key" className="self-start sm:self-auto" />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#9BA3B3]">
                Store it as <code className="font-mono text-[#C9CEDB]">PARSORY_API_KEY</code> in your CI secret manager.
              </p>
              <button type="button" onClick={onDismissRevealed} className={cn(GHOST_BUTTON, "h-11 px-3 text-xs sm:h-8")}>
                <Check aria-hidden="true" className="h-3.5 w-3.5 text-[#34D399]" />
                I&apos;ve stored it
              </button>
            </div>
          </section>
        )}

        <section aria-labelledby="api-keys-list-title" className={cn(PANEL_CLASS, "overflow-hidden")}>
          <div className="px-5 pb-3 pt-5">
            <PanelHeader
              titleId="api-keys-list-title"
              title="Your keys"
              description="Keys are stored hashed. Only the prefix is shown after creation."
            />
          </div>
          {!loaded ? (
            <div aria-hidden="true" className="mx-5 mb-5 h-24 animate-pulse rounded-2xl bg-white/[0.04] motion-reduce:animate-none" />
          ) : apiKeys.length === 0 ? (
            <p className="mx-5 mb-5 rounded-2xl border border-dashed border-white/[0.1] px-4 py-8 text-center text-sm text-[#9BA3B3]">
              No API keys yet. Generate one to call <code className="font-mono text-[#C9CEDB]">POST /api/v1/scan</code>.
            </p>
          ) : (
            <ul className="divide-y divide-white/[0.05] border-t border-white/[0.06]">
              {apiKeys.map((apiKey) => (
                <KeyRow key={apiKey.id} apiKey={apiKey} onRevoke={onRevoke} />
              ))}
            </ul>
          )}
        </section>
      </div>

      <aside aria-labelledby="api-usage-title" className={cn(PANEL_CLASS, "h-fit p-5 lg:col-span-5")}>
        <PanelHeader
          titleId="api-usage-title"
          icon={<ArrowRight className="h-4 w-4 text-[#9BA3B3]" />}
          title="Use it in CI/CD"
          description="Queue a scan from any pipeline. Limit: 60 scans per hour per key."
        />
        <CodeBlock className="mt-4" label="curl · POST /api/v1/scan" language="shell" code={usageSnippet(apiOrigin)} />
        <Link
          href="/api-docs"
          className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[#E6E9F5] underline decoration-white/25 underline-offset-2 outline-none hover:decoration-white/60 focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-0"
        >
          Explore API Docs
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </aside>
    </div>
  );
}
