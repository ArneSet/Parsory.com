import { describe, expect, it, vi } from "vitest";
import Stripe from "stripe";
import { hasDeepReportAccess } from "@/lib/billing/entitlements";
import {
  buildCancellationConfirmationHtml,
  buildCancellationConfirmationText,
} from "@/lib/billing/email";
import {
  AUDIT_PASS_CREDITS_GRANT,
  COMMERCIAL_PLANS,
  cancellationRequestSchema,
  checkoutRequestSchema,
  getPaidPlanDefinition,
} from "@/lib/billing/plans";
import {
  processStripeWebhookEvent,
  type WebhookStore,
} from "@/lib/billing/webhook-processor";

function createInMemoryWebhookStore() {
  const seen = new Set<string>();
  const grants: Array<{ userId?: string; credits: number; unlockScanId?: string }> = [];
  const subs: Array<{ userId?: string; status: string; stripeSubscriptionId?: string }> = [];
  const syncs: Array<{ stripeSubscriptionId?: string; status: string; cancelAtPeriodEnd?: boolean }> = [];
  const linkedConsents: Array<{ consentId: string; sessionId: string }> = [];

  const store: WebhookStore = {
    async claimEvent(eventId) {
      if (seen.has(eventId)) return false;
      seen.add(eventId);
      return true;
    },
    async grantAuditPassCredits(params) {
      grants.push({
        userId: params.userId,
        credits: params.credits,
        unlockScanId: params.unlockScanId,
      });
    },
    async upsertProSubscription(params) {
      subs.push({
        userId: params.userId,
        status: params.status,
        stripeSubscriptionId: params.stripeSubscriptionId,
      });
    },
    async syncSubscriptionByCustomerOrId(params) {
      syncs.push({
        stripeSubscriptionId: params.stripeSubscriptionId,
        status: params.status,
        cancelAtPeriodEnd: params.cancelAtPeriodEnd,
      });
    },
    async linkCheckoutConsentSession(consentId, sessionId) {
      linkedConsents.push({ consentId, sessionId });
    },
  };

  return { store, grants, subs, syncs, linkedConsents };
}

describe("Stripe webhook signature verification & idempotent processing", () => {
  it("verifies signed webhook payloads and rejects tampered signatures", () => {
    const stripe = new Stripe("sk_test_dummy_for_unit_test_only");
    const secret = "whsec_unit_test_secret_123456";
    const payload = JSON.stringify({
      id: "evt_sig_check_1",
      object: "event",
      type: "checkout.session.completed",
      data: { object: { id: "cs_test_1", mode: "payment" } },
    });

    const validHeader = stripe.webhooks.generateTestHeaderString({
      payload,
      secret,
    });

    const verified = stripe.webhooks.constructEvent(payload, validHeader, secret);
    expect(verified.id).toBe("evt_sig_check_1");

    expect(() =>
      stripe.webhooks.constructEvent(payload, "t=123,v1=invalid_signature", secret),
    ).toThrow();
  });

  it("enforces strict idempotency on duplicate checkout.session.completed events", async () => {
    const { store, grants, linkedConsents } = createInMemoryWebhookStore();
    const event = {
      id: "evt_audit_pass_001",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_audit_1",
          mode: "payment",
          payment_status: "paid",
          customer: "cus_test_1",
          metadata: {
            userId: "user-123",
            tier: "audit_pass",
            consentId: "consent-abc",
            returnScanId: "scan-xyz",
          },
        },
      },
    } as unknown as Stripe.Event;

    const first = await processStripeWebhookEvent(event, store);
    const second = await processStripeWebhookEvent(event, store);

    expect(first.status).toBe("processed");
    expect(second.status).toBe("duplicate");
    expect(grants).toHaveLength(1);
    expect(grants[0]).toEqual({
      userId: "user-123",
      credits: AUDIT_PASS_CREDITS_GRANT,
      unlockScanId: "scan-xyz",
    });
    expect(linkedConsents).toEqual([
      { consentId: "consent-abc", sessionId: "cs_test_audit_1" },
    ]);
  });

  it("activates and cancels Pro Continuous across subscription lifecycle events", async () => {
    const { store, subs, syncs } = createInMemoryWebhookStore();

    const completed = {
      id: "evt_sub_start_1",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_pro_1",
          mode: "subscription",
          customer: "cus_pro_1",
          subscription: "sub_pro_1",
          metadata: { userId: "user-pro", tier: "pro_monthly" },
        },
      },
    } as unknown as Stripe.Event;

    const updated = {
      id: "evt_sub_upd_1",
      type: "customer.subscription.updated",
      data: {
        object: {
          id: "sub_pro_1",
          customer: "cus_pro_1",
          status: "active",
          cancel_at_period_end: true,
          items: { data: [{ current_period_end: 1800000000 }] },
        },
      },
    } as unknown as Stripe.Event;

    const deleted = {
      id: "evt_sub_del_1",
      type: "customer.subscription.deleted",
      data: {
        object: {
          id: "sub_pro_1",
          customer: "cus_pro_1",
          status: "canceled",
          cancel_at_period_end: false,
          items: { data: [] },
        },
      },
    } as unknown as Stripe.Event;

    await processStripeWebhookEvent(completed, store);
    await processStripeWebhookEvent(updated, store);
    await processStripeWebhookEvent(deleted, store);

    expect(subs).toHaveLength(1);
    expect(subs[0]?.status).toBe("active");
    expect(syncs).toHaveLength(2);
    expect(syncs[0]?.cancelAtPeriodEnd).toBe(true);
    expect(syncs[1]?.status).toBe("canceled");
  });
});

describe("§ 356 Abs. 4/5 BGB withdrawal waiver enforcement", () => {
  it("rejects checkout requests without explicit withdrawalWaiverAccepted === true", () => {
    expect(
      checkoutRequestSchema.safeParse({
        tier: "audit_pass",
        withdrawalWaiverAccepted: false,
      }).success,
    ).toBe(false);

    expect(
      checkoutRequestSchema.safeParse({
        tier: "pro_monthly",
      }).success,
    ).toBe(false);
  });

  it("rejects protocol-relative open redirects in returnPath", () => {
    expect(
      checkoutRequestSchema.safeParse({
        tier: "audit_pass",
        withdrawalWaiverAccepted: true,
        returnPath: "//evil.example/phish",
      }).success,
    ).toBe(false);
  });

  it("accepts valid waiver consent with safe relative returnPath", () => {
    const res = checkoutRequestSchema.safeParse({
      tier: "pro_monthly",
      withdrawalWaiverAccepted: true,
      returnPath: "/dashboard",
    });
    expect(res.success).toBe(true);
  });
});

describe("§ 312k BGB 2-step cancellation validation & receipt email", () => {
  it("requires Step 2 confirmation and reason for extraordinary termination", () => {
    expect(
      cancellationRequestSchema.safeParse({
        email: "user@example.de",
        terminationType: "ordinary",
        confirmed: false,
      }).success,
    ).toBe(false);

    expect(
      cancellationRequestSchema.safeParse({
        email: "user@example.de",
        terminationType: "extraordinary",
        reason: "short",
        confirmed: true,
      }).success,
    ).toBe(false);

    const valid = cancellationRequestSchema.safeParse({
      email: "User@Example.de",
      terminationType: "ordinary",
      confirmed: true,
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.email).toBe("user@example.de");
    }
  });

  it("escapes user input and renders statutory § 312k BGB confirmation details", () => {
    const payload = {
      email: "customer@example.de",
      requestId: "req-12345678",
      receivedAtIso: "2026-12-02T17:30:00.000Z",
      terminationType: "ordinary" as const,
      reference: '<script>alert("xss")</script>',
      effectiveEndDateIso: "2027-01-02T17:30:00.000Z",
      status: "scheduled" as const,
    };

    const html = buildCancellationConfirmationHtml(payload);
    const text = buildCancellationConfirmationText(payload);

    expect(html).toContain("§ 312k");
    expect(html).toContain("Hönower Straße 189");
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;");
    expect(text).toContain("req-12345678");
    expect(text).toContain("service@parsory.com");
  });
});

describe("Entitlement helper & PAngV exact price catalog", () => {
  it("grants access to Pro users or unlocked scans, denies locked Free scans", () => {
    expect(hasDeepReportAccess({ plan: "pro" }, { deepUnlocked: false })).toBe(true);
    expect(hasDeepReportAccess({ plan: "free" }, { deepUnlocked: true })).toBe(true);
    expect(hasDeepReportAccess({ plan: "free" }, { deepUnlocked: false })).toBe(false);
    expect(hasDeepReportAccess(null, { deepUnlocked: false })).toBe(false);
    expect(vi.fn()).toBeDefined();
  });

  it("matches exact Stripe EUR catalog prices (8.99 € one-time, 18.95 € / month)", () => {
    expect(COMMERCIAL_PLANS).toHaveLength(3);
    const auditPass = getPaidPlanDefinition("audit_pass");
    const proMonthly = getPaidPlanDefinition("pro_monthly");

    expect(auditPass.priceEur).toBe(8.99);
    expect(auditPass.priceDisplay).toBe("8.99 €");
    expect(auditPass.priceDisplayDe).toBe("8,99 €");

    expect(proMonthly.priceEur).toBe(18.95);
    expect(proMonthly.priceDisplay).toBe("18.95 €");
    expect(proMonthly.priceDisplayDe).toBe("18,95 €");
  });
});
