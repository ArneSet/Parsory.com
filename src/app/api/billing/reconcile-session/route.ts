import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import {
  BillingConfigurationError,
  getStripeClient,
} from "@/lib/billing/stripe";
import {
  createDrizzleWebhookStore,
  fulfillCheckoutSession,
  normalizeSubscriptionStatus,
  readSubscriptionPeriodEnd,
  type FulfillCheckoutOptions,
} from "@/lib/billing/webhook-processor";
import { checkRateLimit } from "@/lib/redis";
import {
  CHECKOUT_SESSION_ID_RE,
  isReconcilableSession,
} from "@/lib/billing/reconcile-policy";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  sessionId: z
    .string()
    .trim()
    .regex(CHECKOUT_SESSION_ID_RE, "Invalid Checkout Session ID."),
});

/**
 * Return-page reconciliation for Stripe Checkout (`success_url` carries
 * `session_id={CHECKOUT_SESSION_ID}`).
 *
 * Stripe recommends fulfilling on both the webhook and the return page so
 * customers never land on an empty dashboard while a webhook is delayed or
 * misconfigured. Fulfillment is shared with the webhook and idempotent per
 * Checkout Session, so whichever arrives first grants and the other no-ops.
 *
 * Security: the signed-in user must own the session (metadata.userId or
 * client_reference_id); foreign or unknown sessions return 404.
 */
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Please sign in to confirm your purchase.", code: "AUTH_REQUIRED" },
        { status: 401 },
      );
    }

    const rate = await checkRateLimit({
      key: `billing:reconcile:${user.id}`,
      limit: 12,
      windowSeconds: 60,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many confirmation attempts. Please wait a moment.", code: "RATE_LIMITED" },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
      );
    }

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request.", code: "INVALID_SESSION" },
        { status: 400 },
      );
    }

    const stripe = getStripeClient();
    let session;
    try {
      session = await stripe.checkout.sessions.retrieve(parsed.data.sessionId);
    } catch {
      return NextResponse.json(
        { error: "Checkout session not found.", code: "SESSION_NOT_FOUND" },
        { status: 404 },
      );
    }

    const ownerId = session.metadata?.userId || session.client_reference_id;
    if (!ownerId || ownerId !== user.id) {
      return NextResponse.json(
        { error: "Checkout session not found.", code: "SESSION_NOT_FOUND" },
        { status: 404 },
      );
    }

    if (!isReconcilableSession(session.created)) {
      return NextResponse.json({ state: "expired", tier: session.metadata?.tier ?? null });
    }

    const options: FulfillCheckoutOptions = {};
    if (session.mode === "subscription" && session.subscription) {
      // Authoritative state, so an old success URL cannot revive a cancelled plan.
      const subscriptionId =
        typeof session.subscription === "string" ? session.subscription : session.subscription.id;
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      options.subscription = {
        status: normalizeSubscriptionStatus(subscription.status),
        currentPeriodEnd: readSubscriptionPeriodEnd(subscription),
        cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
      };
    }

    const result = await fulfillCheckoutSession(session, createDrizzleWebhookStore(), options);
    if (result.state === "fulfilled") {
      console.info(
        `[api/billing/reconcile-session] ${session.id} fulfilled on return page (${result.tier}).`,
      );
    }
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof BillingConfigurationError) {
      return NextResponse.json(
        { error: "Billing is not configured.", code: "BILLING_UNCONFIGURED" },
        { status: 503 },
      );
    }
    console.error("[api/billing/reconcile-session POST] Error:", err);
    return NextResponse.json(
      { error: "Could not confirm the purchase right now.", code: "RECONCILE_FAILED" },
      { status: 500 },
    );
  }
}
