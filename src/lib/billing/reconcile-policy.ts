/**
 * Shared, side-effect-free rules for return-page Checkout reconciliation.
 */

/**
 * Sessions created before per-session fulfillment claims existed were granted
 * by the webhook without a claim row; reconciling them again would double-grant.
 * (2026-12-13T14:30:00Z. Every earlier session was a Stripe Sandbox test.)
 */
export const RECONCILE_MIN_SESSION_CREATED = 1797172200;

/** Success URLs older than this are only reported, never fulfilled again. */
export const RECONCILE_MAX_SESSION_AGE_SECONDS = 24 * 60 * 60;

export const CHECKOUT_SESSION_ID_RE = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;

export function isReconcilableSession(
  createdEpochSeconds: number,
  nowEpochSeconds: number = Math.floor(Date.now() / 1000),
): boolean {
  return (
    createdEpochSeconds >= RECONCILE_MIN_SESSION_CREATED &&
    nowEpochSeconds - createdEpochSeconds <= RECONCILE_MAX_SESSION_AGE_SECONDS
  );
}

export type ReconcileState =
  | "fulfilled"
  | "already_fulfilled"
  | "pending"
  | "expired"
  | "ignored";

export interface ReconcileResponse {
  state: ReconcileState;
  tier: "audit_pass" | "pro_monthly" | null;
  creditsGranted?: number;
  subscriptionStatus?: string;
}
