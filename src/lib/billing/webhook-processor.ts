import type Stripe from "stripe";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  checkoutConsents,
  processedStripeEvents,
  scans,
  users,
} from "@/db/schema";
import { AUDIT_PASS_CREDITS_GRANT } from "@/lib/billing/plans";
import type { SubscriptionStatus } from "@/types/scan";

export interface WebhookStore {
  /**
   * Atomically claims an event ID. Returns `true` if this is the first time
   * processing the event, or `false` if already processed (idempotent no-op).
   */
  claimEvent(eventId: string, eventType: string): Promise<boolean>;
  grantAuditPassCredits(params: {
    userId?: string;
    email?: string;
    stripeCustomerId?: string;
    credits: number;
    unlockScanId?: string;
  }): Promise<void>;
  upsertProSubscription(params: {
    userId?: string;
    email?: string;
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
    status: SubscriptionStatus;
    currentPeriodEnd?: Date | null;
    cancelAtPeriodEnd?: boolean;
  }): Promise<void>;
  syncSubscriptionByCustomerOrId(params: {
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
    status: SubscriptionStatus;
    currentPeriodEnd?: Date | null;
    cancelAtPeriodEnd?: boolean;
  }): Promise<void>;
  linkCheckoutConsentSession(consentId: string, sessionId: string): Promise<void>;
}

const ACTIVE_SUBSCRIPTION_STATUSES = new Set<SubscriptionStatus>([
  "active",
  "trialing",
  "past_due",
]);

function normalizeSubscriptionStatus(raw: string | null | undefined): SubscriptionStatus {
  switch (raw) {
    case "active":
    case "trialing":
    case "past_due":
    case "canceled":
    case "incomplete":
    case "unpaid":
      return raw;
    default:
      return "canceled";
  }
}

function readSubscriptionPeriodEnd(sub: Stripe.Subscription): Date | null {
  const firstItemEnd = sub.items?.data?.[0]?.current_period_end;
  if (typeof firstItemEnd === "number" && firstItemEnd > 0) {
    return new Date(firstItemEnd * 1000);
  }
  const legacyEnd = (sub as unknown as { current_period_end?: number })
    .current_period_end;
  if (typeof legacyEnd === "number" && legacyEnd > 0) {
    return new Date(legacyEnd * 1000);
  }
  return null;
}

export interface ProcessWebhookResult {
  status: "processed" | "duplicate" | "ignored";
  eventId: string;
  eventType: string;
}

/**
 * Pure, strictly idempotent Stripe webhook handler.
 */
export async function processStripeWebhookEvent(
  event: Stripe.Event,
  store: WebhookStore,
): Promise<ProcessWebhookResult> {
  const claimed = await store.claimEvent(event.id, event.type);
  if (!claimed) {
    return { status: "duplicate", eventId: event.id, eventType: event.type };
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const metadata = session.metadata ?? {};
      const userId = metadata.userId || session.client_reference_id || undefined;
      const email =
        session.customer_details?.email?.toLowerCase() ??
        session.customer_email?.toLowerCase() ??
        metadata.email?.toLowerCase() ??
        undefined;
      const stripeCustomerId =
        typeof session.customer === "string"
          ? session.customer
          : session.customer?.id;
      const consentId = metadata.consentId;

      if (consentId && session.id) {
        await store.linkCheckoutConsentSession(consentId, session.id);
      }

      const tier = metadata.tier;
      if (session.mode === "payment" || tier === "audit_pass") {
        if (session.payment_status === "paid" || session.payment_status === "no_payment_required") {
          await store.grantAuditPassCredits({
            userId,
            email,
            stripeCustomerId,
            credits: AUDIT_PASS_CREDITS_GRANT,
            unlockScanId: metadata.returnScanId || undefined,
          });
        }
      } else if (session.mode === "subscription" || tier === "pro_monthly") {
        const stripeSubscriptionId =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription?.id;

        await store.upsertProSubscription({
          userId,
          email,
          stripeCustomerId,
          stripeSubscriptionId,
          status: "active",
          cancelAtPeriodEnd: false,
        });
      }

      return { status: "processed", eventId: event.id, eventType: event.type };
    }

    case "invoice.paid": {
      const invoice = event.data.object as Stripe.Invoice;
      const stripeCustomerId =
        typeof invoice.customer === "string"
          ? invoice.customer
          : invoice.customer?.id;
      const subDetails = invoice.parent?.subscription_details;
      const rawSub = subDetails?.subscription;
      const stripeSubscriptionId =
        typeof rawSub === "string" ? rawSub : rawSub?.id;

      if (stripeSubscriptionId || stripeCustomerId) {
        const periodEndEpoch = invoice.lines?.data?.[0]?.period?.end;
        const currentPeriodEnd =
          typeof periodEndEpoch === "number" && periodEndEpoch > 0
            ? new Date(periodEndEpoch * 1000)
            : null;

        if (stripeSubscriptionId) {
          await store.syncSubscriptionByCustomerOrId({
            stripeCustomerId,
            stripeSubscriptionId,
            status: "active",
            currentPeriodEnd,
          });
        }
      }

      return { status: "processed", eventId: event.id, eventType: event.type };
    }

    case "customer.subscription.updated": {
      const sub = event.data.object as Stripe.Subscription;
      const stripeCustomerId =
        typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
      await store.syncSubscriptionByCustomerOrId({
        stripeCustomerId,
        stripeSubscriptionId: sub.id,
        status: normalizeSubscriptionStatus(sub.status),
        currentPeriodEnd: readSubscriptionPeriodEnd(sub),
        cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
      });
      return { status: "processed", eventId: event.id, eventType: event.type };
    }

    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const stripeCustomerId =
        typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
      await store.syncSubscriptionByCustomerOrId({
        stripeCustomerId,
        stripeSubscriptionId: sub.id,
        status: "canceled",
        currentPeriodEnd: readSubscriptionPeriodEnd(sub),
        cancelAtPeriodEnd: false,
      });
      return { status: "processed", eventId: event.id, eventType: event.type };
    }

    default:
      return { status: "ignored", eventId: event.id, eventType: event.type };
  }
}

/**
 * Production PostgreSQL / Drizzle WebhookStore implementation.
 */
export function createDrizzleWebhookStore(): WebhookStore {
  const db = getDb();

  async function findUserId(params: {
    userId?: string;
    email?: string;
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
  }): Promise<string | null> {
    if (params.userId) return params.userId;

    if (params.stripeSubscriptionId) {
      const rows = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.stripeSubscriptionId, params.stripeSubscriptionId))
        .limit(1);
      if (rows[0]) return rows[0].id;
    }

    if (params.stripeCustomerId) {
      const rows = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.stripeCustomerId, params.stripeCustomerId))
        .limit(1);
      if (rows[0]) return rows[0].id;
    }

    if (params.email) {
      const rows = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, params.email.toLowerCase()))
        .limit(1);
      if (rows[0]) return rows[0].id;
    }

    return null;
  }

  return {
    async claimEvent(eventId, eventType) {
      const inserted = await db
        .insert(processedStripeEvents)
        .values({ eventId, eventType })
        .onConflictDoNothing({ target: processedStripeEvents.eventId })
        .returning({ eventId: processedStripeEvents.eventId });
      return inserted.length > 0;
    },

    async linkCheckoutConsentSession(consentId, sessionId) {
      await db
        .update(checkoutConsents)
        .set({ stripeCheckoutSessionId: sessionId })
        .where(eq(checkoutConsents.id, consentId));
    },

    async grantAuditPassCredits(params) {
      const targetUserId = await findUserId(params);
      if (!targetUserId) return;

      await db.transaction(async (tx) => {
        let creditsToAdd = params.credits;

        // If user purchased directly from a locked scan report, auto-unlock it immediately (consuming 1 of the 3 credits)
        if (params.unlockScanId && creditsToAdd > 0) {
          const [scanRow] = await tx
            .select()
            .from(scans)
            .where(eq(scans.id, params.unlockScanId))
            .limit(1);
          if (scanRow) {
            if (
              !scanRow.deepUnlocked &&
              (scanRow.userId === null || scanRow.userId === targetUserId)
            ) {
              await tx
                .update(scans)
                .set({
                  deepUnlocked: true,
                  ...(scanRow.userId === null ? { userId: targetUserId } : {}),
                })
                .where(eq(scans.id, params.unlockScanId));
              creditsToAdd -= 1;
            } else if (
              scanRow.isPublic &&
              scanRow.userId !== null &&
              scanRow.userId !== targetUserId
            ) {
              // Public report owned by another user: clone a private unlocked copy for the buyer
              await tx.insert(scans).values({
                userId: targetUserId,
                targetUrl: scanRow.targetUrl,
                normalizedDomain: scanRow.normalizedDomain,
                status: scanRow.status,
                filterMode: scanRow.filterMode,
                agentReadabilityScore: scanRow.agentReadabilityScore,
                metadataIntegrityScore: scanRow.metadataIntegrityScore,
                nodeCount: scanRow.nodeCount,
                durationMs: scanRow.durationMs,
                errorMessage: scanRow.errorMessage,
                checks: scanRow.checks,
                metadataChecks: scanRow.metadataChecks,
                domTree: scanRow.domTree,
                entities: scanRow.entities,
                contentSignals: scanRow.contentSignals,
                machineOutputJson: scanRow.machineOutputJson,
                generatedLlmsTxt: scanRow.generatedLlmsTxt,
                isPublic: false,
                deepUnlocked: true,
                completedAt: scanRow.completedAt,
              });
              creditsToAdd -= 1;
            }
          }
        }

        await tx
          .update(users)
          .set({
            auditPassCredits: sql`${users.auditPassCredits} + ${creditsToAdd}`,
            ...(params.stripeCustomerId
              ? { stripeCustomerId: params.stripeCustomerId }
              : {}),
          })
          .where(eq(users.id, targetUserId));
      });
    },

    async upsertProSubscription(params) {
      const targetUserId = await findUserId(params);
      if (!targetUserId) return;

      const isActive = ACTIVE_SUBSCRIPTION_STATUSES.has(params.status);
      await db
        .update(users)
        .set({
          plan: isActive ? "pro" : "free",
          ...(params.stripeCustomerId
            ? { stripeCustomerId: params.stripeCustomerId }
            : {}),
          ...(params.stripeSubscriptionId
            ? { stripeSubscriptionId: params.stripeSubscriptionId }
            : {}),
          stripeSubscriptionStatus: params.status,
          ...(params.currentPeriodEnd !== undefined
            ? { subscriptionCurrentPeriodEnd: params.currentPeriodEnd }
            : {}),
          ...(params.cancelAtPeriodEnd !== undefined
            ? { cancelAtPeriodEnd: params.cancelAtPeriodEnd }
            : {}),
        })
        .where(eq(users.id, targetUserId));
    },

    async syncSubscriptionByCustomerOrId(params) {
      const targetUserId = await findUserId(params);
      if (!targetUserId) return;

      const isActive = ACTIVE_SUBSCRIPTION_STATUSES.has(params.status);
      await db
        .update(users)
        .set({
          plan: isActive ? "pro" : "free",
          stripeSubscriptionStatus: params.status,
          ...(params.stripeSubscriptionId
            ? { stripeSubscriptionId: params.stripeSubscriptionId }
            : {}),
          ...(params.currentPeriodEnd !== undefined
            ? { subscriptionCurrentPeriodEnd: params.currentPeriodEnd }
            : {}),
          ...(params.cancelAtPeriodEnd !== undefined
            ? { cancelAtPeriodEnd: params.cancelAtPeriodEnd }
            : {}),
        })
        .where(eq(users.id, targetUserId));
    },
  };
}
