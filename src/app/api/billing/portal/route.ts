import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  BillingConfigurationError,
  ensureStripeCustomerForUser,
  getStripeClient,
} from "@/lib/billing/stripe";
import { getPublicAppOrigin } from "@/lib/utils/public-origin";

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required.", code: "AUTH_REQUIRED" },
        { status: 401 },
      );
    }

    const customerId = await ensureStripeCustomerForUser({
      userId: user.id,
      email: user.email,
      existingCustomerId: user.stripeCustomerId,
    });

    const stripe = getStripeClient();
    const origin = getPublicAppOrigin();
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${origin}/dashboard`,
    });

    return NextResponse.json({ url: portalSession.url });
  } catch (err) {
    if (err instanceof BillingConfigurationError) {
      return NextResponse.json(
        { error: "Stripe billing portal is not configured in this environment." },
        { status: 503 },
      );
    }
    console.error("[api/billing/portal POST] Error:", err);
    return NextResponse.json(
      { error: "Unable to open Stripe Billing Portal." },
      { status: 500 },
    );
  }
}
