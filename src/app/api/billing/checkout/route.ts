import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { LEGAL_ENTITY, LEGAL_POLICY_VERSION } from "@/config/legal";
import { getDb } from "@/db";
import { checkoutConsents } from "@/db/schema";
import { getClientIp, getCurrentUser } from "@/lib/auth/session";
import {
  checkoutRequestSchema,
  getPaidPlanDefinition,
} from "@/lib/billing/plans";
import {
  BillingConfigurationError,
  buildSupplierInvoiceCustomFields,
  ensureStripeCustomerForUser,
  getStripeClient,
  resolveStripePriceId,
} from "@/lib/billing/stripe";
import { getPublicAppOrigin } from "@/lib/utils/public-origin";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          error: "Please sign in with your email code before checking out.",
          code: "AUTH_REQUIRED",
        },
        { status: 401 },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = checkoutRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Invalid checkout request or missing withdrawal waiver consent.",
          code: "INVALID_CHECKOUT_REQUEST",
        },
        { status: 400 },
      );
    }

    const { tier, returnPath, returnScanId } = parsed.data;
    const plan = getPaidPlanDefinition(tier);
    const priceId = resolveStripePriceId(tier);
    const stripe = getStripeClient();

    const acceptedAt = new Date();
    const acceptedAtIso = acceptedAt.toISOString();
    const clientIp = getClientIp(request);
    const userAgent = request.headers.get("user-agent")?.slice(0, 512) ?? null;

    // Persist immutable § 356 Abs. 4/5 BGB consent audit record BEFORE calling Stripe
    const db = getDb();
    const [consentRow] = await db
      .insert(checkoutConsents)
      .values({
        userId: user.id,
        email: user.email,
        tier,
        policyVersion: LEGAL_POLICY_VERSION,
        withdrawalWaiverAcceptedAt: acceptedAt,
        ipAddress: clientIp,
        userAgent,
      })
      .returning({ id: checkoutConsents.id });

    const consentId = consentRow!.id;
    const customerId = await ensureStripeCustomerForUser({
      userId: user.id,
      email: user.email,
      existingCustomerId: user.stripeCustomerId,
    });

    const origin = getPublicAppOrigin();
    const safeReturn = returnPath ?? "/dashboard";
    const successSeparator = safeReturn.includes("?") ? "&" : "?";
    const successUrl = `${origin}${safeReturn}${successSeparator}checkout=success&tier=${tier}&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${origin}/pricing?checkout=canceled&tier=${tier}`;

    const auditMetadata: Record<string, string> = {
      userId: user.id,
      email: user.email,
      tier,
      consentId,
      policy_version: LEGAL_POLICY_VERSION,
      withdrawal_waiver_accepted_at: acceptedAtIso,
      tax_regime: "kleinunternehmer_19_ustg",
      ...(returnScanId ? { returnScanId } : {}),
    };

    const session =
      tier === "audit_pass"
        ? await stripe.checkout.sessions.create({
            mode: "payment",
            customer: customerId,
            client_reference_id: user.id,
            line_items: [{ price: priceId, quantity: 1 }],
            success_url: successUrl,
            cancel_url: cancelUrl,
            allow_promotion_codes: true,
            automatic_tax: { enabled: false },
            billing_address_collection: "required",
            customer_update: { address: "auto", name: "auto" },
            metadata: auditMetadata,
            payment_intent_data: {
              description: `${plan.name} — ${LEGAL_ENTITY.vatNoticeDe}`,
              metadata: auditMetadata,
            },
            invoice_creation: {
              enabled: true,
              invoice_data: {
                description: `${plan.name} (3 Report-Freischaltungen) — ${LEGAL_ENTITY.domain}`,
                footer: LEGAL_ENTITY.invoiceVatFooter,
                custom_fields: buildSupplierInvoiceCustomFields(),
                metadata: auditMetadata,
              },
            },
          })
        : await stripe.checkout.sessions.create({
            mode: "subscription",
            customer: customerId,
            client_reference_id: user.id,
            line_items: [{ price: priceId, quantity: 1 }],
            success_url: successUrl,
            cancel_url: cancelUrl,
            allow_promotion_codes: true,
            automatic_tax: { enabled: false },
            billing_address_collection: "required",
            customer_update: { address: "auto", name: "auto" },
            metadata: auditMetadata,
            subscription_data: {
              description: `${plan.name} — ${LEGAL_ENTITY.vatNoticeDe}`,
              metadata: auditMetadata,
            },
          });

    await db
      .update(checkoutConsents)
      .set({ stripeCheckoutSessionId: session.id })
      .where(eq(checkoutConsents.id, consentId));

    if (!session.url) {
      throw new Error("Stripe Checkout session did not return a redirect URL.");
    }

    return NextResponse.json({
      url: session.url,
      sessionId: session.id,
      consentId,
    });
  } catch (err) {
    if (err instanceof BillingConfigurationError) {
      console.error("[api/billing/checkout] Configuration error:", err.message);
      return NextResponse.json(
        {
          error:
            "Billing is temporarily unavailable while Stripe configuration is being completed.",
          code: "BILLING_UNCONFIGURED",
        },
        { status: 503 },
      );
    }
    console.error("[api/billing/checkout POST] Error:", err);
    return NextResponse.json(
      { error: "Unable to initiate Stripe Checkout right now." },
      { status: 500 },
    );
  }
}
