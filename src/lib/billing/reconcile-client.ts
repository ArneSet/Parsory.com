import type { ReconcileResponse } from "@/lib/billing/reconcile-policy";
import { CHECKOUT_SESSION_ID_RE } from "@/lib/billing/reconcile-policy";

export type CheckoutConfirmation =
  | { kind: "confirmed"; tier: "audit_pass" | "pro_monthly" | null; creditsGranted?: number }
  | { kind: "pending" }
  | { kind: "delayed" }
  | { kind: "stale" };

const RETRY_DELAYS_MS = [0, 1500, 3500] as const;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Confirms a Stripe Checkout return by asking the server to reconcile the
 * session (idempotent with the webhook). Retries briefly; never claims success
 * without a server answer.
 */
export async function confirmCheckoutSession(
  sessionId: string | null,
  signal?: AbortSignal,
): Promise<CheckoutConfirmation> {
  if (!sessionId || !CHECKOUT_SESSION_ID_RE.test(sessionId)) return { kind: "delayed" };

  for (const delay of RETRY_DELAYS_MS) {
    if (delay > 0) await wait(delay);
    if (signal?.aborted) return { kind: "delayed" };
    try {
      const res = await fetch("/api/billing/reconcile-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({ sessionId }),
        signal,
      });
      if (!res.ok) {
        // 4xx other than rate limiting will not heal by retrying.
        if (res.status >= 400 && res.status < 500 && res.status !== 429) {
          return { kind: "delayed" };
        }
        continue;
      }
      const data = (await res.json()) as ReconcileResponse;
      if (data.state === "fulfilled" || data.state === "already_fulfilled") {
        return { kind: "confirmed", tier: data.tier, creditsGranted: data.creditsGranted };
      }
      if (data.state === "pending") return { kind: "pending" };
      // "expired" / "ignored": an old or foreign-mode success URL. Say nothing;
      // the account summary itself is the truth.
      return { kind: "stale" };
    } catch {
      if (signal?.aborted) return { kind: "delayed" };
    }
  }
  return { kind: "delayed" };
}

/** Removes `checkout`, `tier` and `session_id` so a reload never re-runs the flow. */
export function stripCheckoutParams(): void {
  try {
    const url = new URL(window.location.href);
    ["checkout", "tier", "session_id"].forEach((key) => url.searchParams.delete(key));
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  } catch {
    // Non-fatal.
  }
}
