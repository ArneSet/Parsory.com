import { NextResponse } from "next/server";
import type Stripe from "stripe";
import {
  BillingConfigurationError,
  getStripeClient,
} from "@/lib/billing/stripe";
import {
  createDrizzleWebhookStore,
  processStripeWebhookEvent,
} from "@/lib/billing/webhook-processor";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const signature = request.headers.get("stripe-signature");
    if (!signature) {
      return NextResponse.json(
        { error: "Missing stripe-signature header." },
        { status: 400 },
      );
    }

    const webhookSecret = env.stripeWebhookSecret;
    if (!webhookSecret) {
      console.error("[api/webhooks/stripe] STRIPE_WEBHOOK_SECRET is not configured.");
      return NextResponse.json(
        { error: "Webhook endpoint is not configured." },
        { status: 503 },
      );
    }

    // Raw text payload is required for HMAC signature verification
    const rawBody = await request.text();
    const stripe = getStripeClient();

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    } catch (err) {
      console.warn(
        "[api/webhooks/stripe] Invalid signature:",
        err instanceof Error ? err.message : "unknown",
      );
      return NextResponse.json(
        { error: "Invalid Stripe webhook signature." },
        { status: 400 },
      );
    }

    const result = await processStripeWebhookEvent(
      event,
      createDrizzleWebhookStore(),
    );

    return NextResponse.json({ received: true, ...result }, { status: 200 });
  } catch (err) {
    if (err instanceof BillingConfigurationError) {
      return NextResponse.json(
        { error: "Stripe billing is not configured." },
        { status: 503 },
      );
    }
    console.error("[api/webhooks/stripe POST] Error:", err);
    return NextResponse.json(
      { error: "Webhook processing failed." },
      { status: 500 },
    );
  }
}
