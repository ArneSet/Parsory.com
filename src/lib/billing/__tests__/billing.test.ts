import { describe, expect, it, vi } from "vitest";
import Stripe from "stripe";
import {
  hasDeepReportAccess,
  redactScanResultForViewer,
} from "@/lib/billing/entitlements";
import {
  buildFixPackFiles,
  safeJsonLdStringify,
} from "@/lib/scanner/fix-pack";
import {
  buildCancellationConfirmationHtml,
  buildCancellationConfirmationText,
} from "@/lib/billing/email";
import {
  AUDIT_PASS_CREDITS_GRANT,
  COMMERCIAL_PLANS,
  FREE_MAX_MONITORED_DOMAINS,
  PRO_MAX_MONITORED_DOMAINS,
  cancellationRequestSchema,
  checkoutRequestSchema,
  getPaidPlanDefinition,
} from "@/lib/billing/plans";
import {
  fulfillCheckoutSession,
  processStripeWebhookEvent,
  type WebhookStore,
} from "@/lib/billing/webhook-processor";
import {
  RECONCILE_MAX_SESSION_AGE_SECONDS,
  RECONCILE_MIN_SESSION_CREATED,
  isReconcilableSession,
} from "@/lib/billing/reconcile-policy";

function createInMemoryWebhookStore() {
  const seen = new Set<string>();
  const fulfilledSessions = new Set<string>();
  const grants: Array<{ userId?: string; credits: number; unlockScanId?: string }> = [];
  const subs: Array<{ userId?: string; status: string; stripeSubscriptionId?: string; cancelAtPeriodEnd?: boolean }> = [];
  const syncs: Array<{ stripeSubscriptionId?: string; status: string; cancelAtPeriodEnd?: boolean }> = [];
  const linkedConsents: Array<{ consentId: string; sessionId: string }> = [];
  const failNextGrant = { value: false };

  const store: WebhookStore = {
    async claimEvent(eventId) {
      if (seen.has(eventId)) return false;
      seen.add(eventId);
      return true;
    },
    async releaseEvent(eventId) {
      seen.delete(eventId);
    },
    async grantAuditPassCredits(params) {
      if (failNextGrant.value) {
        failNextGrant.value = false;
        throw new Error("simulated database outage");
      }
      if (fulfilledSessions.has(params.checkoutSessionId)) return false;
      fulfilledSessions.add(params.checkoutSessionId);
      grants.push({
        userId: params.userId,
        credits: params.credits,
        unlockScanId: params.unlockScanId,
      });
      return true;
    },
    async upsertProSubscription(params) {
      subs.push({
        userId: params.userId,
        status: params.status,
        stripeSubscriptionId: params.stripeSubscriptionId,
        cancelAtPeriodEnd: params.cancelAtPeriodEnd,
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

  return { store, grants, subs, syncs, linkedConsents, failNextGrant };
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

describe("Checkout fulfillment: webhook + return-page reconciliation", () => {
  const paidSession = {
    id: "cs_test_race_000001",
    mode: "payment",
    status: "complete",
    payment_status: "paid",
    customer: "cus_race_1",
    metadata: { userId: "user-race", tier: "audit_pass", consentId: "consent-race" },
  } as unknown as Stripe.Checkout.Session;

  it("grants credits exactly once when the webhook and the return page both fulfill a session", async () => {
    const { store, grants } = createInMemoryWebhookStore();
    const webhookEvent = {
      id: "evt_race_1",
      type: "checkout.session.completed",
      data: { object: paidSession },
    } as unknown as Stripe.Event;

    const fromReturnPage = await fulfillCheckoutSession(paidSession, store);
    const fromWebhook = await processStripeWebhookEvent(webhookEvent, store);
    const reloadedReturnPage = await fulfillCheckoutSession(paidSession, store);

    expect(fromReturnPage).toEqual({ state: "fulfilled", tier: "audit_pass", creditsGranted: AUDIT_PASS_CREDITS_GRANT });
    expect(fromWebhook.status).toBe("processed");
    expect(reloadedReturnPage).toEqual({ state: "already_fulfilled", tier: "audit_pass" });
    expect(grants).toHaveLength(1);
  });

  it("releases the event claim on failure so Stripe's retry still grants the credits", async () => {
    const { store, grants, failNextGrant } = createInMemoryWebhookStore();
    const event = {
      id: "evt_retry_1",
      type: "checkout.session.completed",
      data: { object: { ...paidSession, id: "cs_test_retry_000001" } },
    } as unknown as Stripe.Event;

    failNextGrant.value = true;
    await expect(processStripeWebhookEvent(event, store)).rejects.toThrow("simulated database outage");
    const retried = await processStripeWebhookEvent(event, store);

    expect(retried.status).toBe("processed");
    expect(grants).toHaveLength(1);
  });

  it("does not grant unpaid (async) payments and reports them as pending", async () => {
    const { store, grants } = createInMemoryWebhookStore();
    const result = await fulfillCheckoutSession(
      { ...paidSession, id: "cs_test_unpaid_00001", payment_status: "unpaid" } as Stripe.Checkout.Session,
      store,
    );
    expect(result).toEqual({ state: "pending", tier: "audit_pass" });
    expect(grants).toHaveLength(0);
  });

  it("uses Stripe's authoritative subscription state so an old success URL cannot revive a cancelled plan", async () => {
    const { store, subs } = createInMemoryWebhookStore();
    const proSession = {
      id: "cs_test_pro_old_0001",
      mode: "subscription",
      status: "complete",
      customer: "cus_pro_old",
      subscription: "sub_pro_old",
      metadata: { userId: "user-pro-old", tier: "pro_monthly" },
    } as unknown as Stripe.Checkout.Session;

    const result = await fulfillCheckoutSession(proSession, store, {
      subscription: { status: "canceled", currentPeriodEnd: null, cancelAtPeriodEnd: false },
    });

    expect(result).toEqual({ state: "fulfilled", tier: "pro_monthly", subscriptionStatus: "canceled" });
    expect(subs[0]?.status).toBe("canceled");
  });

  it("only reconciles fresh sessions created after per-session claims existed", () => {
    const now = RECONCILE_MIN_SESSION_CREATED + 3600;
    expect(isReconcilableSession(RECONCILE_MIN_SESSION_CREATED + 60, now)).toBe(true);
    expect(isReconcilableSession(RECONCILE_MIN_SESSION_CREATED - 1, now)).toBe(false);
    expect(
      isReconcilableSession(
        RECONCILE_MIN_SESSION_CREATED + 10,
        RECONCILE_MIN_SESSION_CREATED + 10 + RECONCILE_MAX_SESSION_AGE_SECONDS + 1,
      ),
    ).toBe(false);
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
  it("grants access to Pro users or owning unlocked scans, never leaks unlocked public scans to strangers", () => {
    expect(hasDeepReportAccess({ id: "u-pro", plan: "pro" }, { userId: "u-other", deepUnlocked: false })).toBe(true);
    expect(hasDeepReportAccess({ id: "u-1", plan: "free" }, { userId: "u-1", deepUnlocked: true })).toBe(true);
    // Strangers (anonymous or other free accounts) MUST NOT see another user's unlocked scan
    expect(hasDeepReportAccess(null, { userId: "u-1", deepUnlocked: true })).toBe(false);
    expect(hasDeepReportAccess({ id: "u-2", plan: "free" }, { userId: "u-1", deepUnlocked: true })).toBe(false);
    expect(hasDeepReportAccess({ id: "u-1", plan: "free" }, { userId: "u-1", deepUnlocked: false })).toBe(false);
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
    expect(AUDIT_PASS_CREDITS_GRANT).toBe(3);

    expect(proMonthly.priceEur).toBe(18.95);
    expect(proMonthly.priceDisplay).toBe("18.95 €");
    expect(proMonthly.priceDisplayDe).toBe("18,95 €");
    expect(FREE_MAX_MONITORED_DOMAINS).toBe(1);
    expect(PRO_MAX_MONITORED_DOMAINS).toBe(5);
  });

  it("enforces Trust-Then-Lock server-side redaction & SHA-256 Fix-Pack integrity + script-tag escaping", () => {
    const sampleScan = {
      id: "11111111-1111-4111-8111-111111111111",
      userId: null,
      targetUrl: "https://example.com",
      normalizedDomain: "example.com",
      status: "completed" as const,
      filterMode: "full" as const,
      agentReadabilityScore: 62,
      metadataIntegrityScore: 70,
      nodeCount: 120,
      durationMs: 1400,
      errorMessage: null,
      checks: [
        {
          id: "ssr_gap",
          label: "SSR Content Availability",
          category: "rendering" as const,
          score: 2,
          maxScore: 14,
          status: "fail" as const,
          summary: "Only 12% raw text.",
          fixHint: "Enable SSR for hero and pricing.",
        },
        {
          id: "llms_txt",
          label: "Agent Manifest (/llms.txt)",
          category: "discovery" as const,
          score: 0,
          maxScore: 12,
          status: "fail" as const,
          summary: "Missing /llms.txt",
          fixHint: "Deploy generated /llms.txt to public root.",
        },
        {
          id: "ai_policy",
          label: "AI Crawler Policy",
          category: "discovery" as const,
          score: 12,
          maxScore: 12,
          status: "pass" as const,
          summary: "All bots allowed.",
          fixHint: "",
        },
      ],
      metadataChecks: null,
      domTree: null,
      entities: [
        {
          type: "Organization" as const,
          label: 'Evil </script><script>alert(1)</script>',
          verified: false,
        },
      ],
      contentSignals: null,
      machineOutputJson: null,
      generatedLlmsTxt: [
        "# Example",
        "> Summary line",
        "## Overview",
        "- Line 4",
        "- Line 5",
        "- SECRET LINE 6 PAID ONLY",
        "- SECRET LINE 7 PAID ONLY",
      ].join("\n"),
      isPublic: true,
      deepUnlocked: false,
      createdAt: "2026-12-03T18:00:00.000Z",
      completedAt: "2026-12-03T18:00:02.000Z",
    };

    const locked = redactScanResultForViewer(sampleScan, false);
    expect(locked.reportAccess?.unlocked).toBe(false);
    // Both ssr_gap and llms_txt lose 12 pts; first fail wins as free sample fix
    expect(locked.reportAccess?.freePreviewFixId).toBe("ssr_gap");
    expect(locked.reportAccess?.lockedFixCount).toBe(1);
    expect(locked.checks?.[0]?.fixHint).toBe("Enable SSR for hero and pricing.");
    expect(locked.checks?.[0]?.fixLocked).toBe(false);
    expect(locked.checks?.[1]?.fixHint).toBe("");
    expect(locked.checks?.[1]?.fixLocked).toBe(true);
    expect(locked.generatedLlmsTxt).not.toContain("SECRET LINE 6");
    expect(locked.reportAccess?.kitManifest).toHaveLength(10);
    expect(locked.reportAccess?.kitManifest.some((f) => f.filename === "MANIFEST.sha256")).toBe(true);
    expect(locked.reportAccess?.kitManifest.some((f) => f.filename === "mcp-server-starter.ts")).toBe(true);
    expect(locked.reportAccess?.kitManifest.some((f) => f.filename === "well-known-mcp-server-card.json")).toBe(true);

    const unlocked = redactScanResultForViewer(sampleScan, true);
    expect(unlocked.reportAccess?.unlocked).toBe(true);
    expect(unlocked.checks?.[1]?.fixHint).toBe("Deploy generated /llms.txt to public root.");
    expect(unlocked.generatedLlmsTxt).toContain("SECRET LINE 6 PAID ONLY");

    const files = buildFixPackFiles(sampleScan);
    const jsonLd = files.find((f) => f.filename === "schema-org.jsonld")?.content ?? "";
    const manifest = files.find((f) => f.filename === "MANIFEST.sha256")?.content ?? "";
    expect(jsonLd).not.toContain("</script>");
    expect(jsonLd).toContain("\\u003c/script\\u003e");
    expect(safeJsonLdStringify({ x: "</script>" })).not.toContain("</script>");
    expect(manifest).toContain("llms.txt");
    expect(manifest).toContain("schema-org.jsonld");
  });
});
