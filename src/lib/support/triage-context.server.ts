import { and, desc, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import {
  cancellationRequests,
  checkoutConsents,
  projects,
  scans,
  supportTickets,
  type SupportAccountTier,
  type SupportTicketCategory,
  type UserRow,
} from "@/db/schema";
import { env } from "@/lib/env";
import { getSupportTopicById } from "@/lib/support/knowledge";
import {
  buildStripeCheckoutSearchUrl,
  buildStripeCustomerDashboardUrl,
  buildStripeSubscriptionDashboardUrl,
  formatPaidTierLabel,
  resolveStripeDashboardMode,
  summarizeUserAgent,
  truncateTriageText,
  type SupportTriageAccount,
  type SupportTriageCancellation,
  type SupportTriageCheckout,
  type SupportTriageContext,
  type SupportTriagePriorTicket,
  type SupportTriageScanDetail,
  type SupportTriageScanSummary,
} from "@/lib/support/triage-context";
import {
  describePriorityReasons,
  sanitizeInternalPath,
} from "@/lib/support/validation";
import type { FilterMode, PaidTier, ScanStatus } from "@/types/scan";

const PARSORY_CANONICAL_ORIGIN = "https://parsory.com";
const RECENT_CHECKOUTS_LIMIT = 3;
const RECENT_SCANS_LIMIT = 5;
const PRIOR_TICKETS_LIMIT = 5;

export interface LoadSupportTriageContextParams {
  currentTicketId: string;
  category: SupportTicketCategory;
  accountTier: SupportAccountTier;
  /** Authenticated session user (only non-null when cookie session was verified). */
  sessionUser: UserRow | null;
  /** Resolved scan ID that was already verified to belong to the submitter (or null). */
  ownedScanId: string | null;
  assistantTopicId: string | null;
  assistantQuery: string | null;
  sourcePath: string | null;
  locale: "en" | "de";
  rawUserAgent: string | null;
}

function buildScanReportUrl(scanId: string): string {
  return `${PARSORY_CANONICAL_ORIGIN}/scan/${encodeURIComponent(scanId)}`;
}

function toIso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

async function safeQuery<T>(label: string, query: Promise<T>, fallback: T): Promise<T> {
  try {
    return await query;
  } catch (err) {
    console.warn(`[support/triage-context] Optional query "${label}" failed:`, err);
    return fallback;
  }
}

/**
 * Loads the data-minimized founder triage dossier for a newly created ticket.
 *
 * Security & GDPR boundary:
 * - When `sessionUser` is present (`sessionVerified = true`), loads account
 *   status, Stripe dashboard links, last 3 checkouts, affected scan + last 5
 *   scans, last 5 prior tickets, and latest cancellation record.
 * - When `sessionUser` is `null` (unauthenticated guest), NEVER loads another
 *   account's Stripe IDs, checkouts, scans, tickets, or cancellations — only
 *   records a coarse `unverifiedAccountMatch` tier flag and, if the visitor
 *   picked one of their own unclaimed anonymous scans, that single scan's detail.
 * - Never blocks ticket creation: any DB query error degrades gracefully.
 */
export async function loadSupportTriageContext(
  params: LoadSupportTriageContextParams,
): Promise<SupportTriageContext> {
  const sessionVerified = params.sessionUser !== null;
  const priorityReasons = describePriorityReasons(params.category, params.accountTier);

  const topic = getSupportTopicById(params.assistantTopicId);
  const assistant = {
    topicId: topic?.id ?? params.assistantTopicId ?? null,
    topicTitle: topic?.title ?? null,
    topicUrl: topic
      ? `${PARSORY_CANONICAL_ORIGIN}/support?topic=${encodeURIComponent(topic.id)}${params.locale === "de" ? "&lang=de" : ""}`
      : null,
    lastQuery: truncateTriageText(params.assistantQuery, 260),
  };

  const origin = {
    sourcePath: sanitizeInternalPath(params.sourcePath) ?? null,
    locale: params.locale,
    clientSummary: summarizeUserAgent(params.rawUserAgent),
  };

  const db = getDb();

  // Affected scan detail (already ownership-checked against sessionUser or anonToken)
  const affectedScanPromise: Promise<SupportTriageScanDetail | null> = params.ownedScanId
    ? safeQuery(
        "affectedScan",
        db
          .select({
            id: scans.id,
            domain: scans.normalizedDomain,
            targetUrl: scans.targetUrl,
            status: scans.status,
            filterMode: scans.filterMode,
            agentReadabilityScore: scans.agentReadabilityScore,
            metadataIntegrityScore: scans.metadataIntegrityScore,
            errorMessage: scans.errorMessage,
            durationMs: scans.durationMs,
            deepUnlocked: scans.deepUnlocked,
            createdAt: scans.createdAt,
            completedAt: scans.completedAt,
          })
          .from(scans)
          .where(eq(scans.id, params.ownedScanId))
          .limit(1)
          .then((rows) => {
            const row = rows[0];
            if (!row) return null;
            return {
              id: row.id,
              domain: row.domain,
              targetUrl: row.targetUrl,
              status: row.status as ScanStatus,
              filterMode: row.filterMode as FilterMode,
              agentReadabilityScore: row.agentReadabilityScore ?? null,
              metadataIntegrityScore: row.metadataIntegrityScore ?? null,
              errorMessage: truncateTriageText(row.errorMessage, 280),
              durationMs: row.durationMs ?? null,
              deepUnlocked: row.deepUnlocked,
              createdAtIso: row.createdAt.toISOString(),
              completedAtIso: row.completedAt ? row.completedAt.toISOString() : null,
              reportUrl: buildScanReportUrl(row.id),
            };
          }),
        null,
      )
    : Promise.resolve(null);

  if (!sessionVerified || !params.sessionUser) {
    const affectedScan = await affectedScanPromise;
    return {
      sessionVerified: false,
      unverifiedAccountMatch:
        params.accountTier === "anonymous" ? null : params.accountTier,
      priorityReasons,
      account: null,
      recentCheckouts: [],
      affectedScan,
      recentScans: [],
      priorTickets: [],
      latestCancellation: null,
      assistant,
      origin,
    };
  }

  const user = params.sessionUser;
  const stripeMode = resolveStripeDashboardMode(env.stripeSecretKey);

  const [
    affectedScan,
    monitoredProjects,
    checkoutRows,
    recentScanRows,
    priorTicketRows,
    cancellationRows,
  ] = await Promise.all([
    affectedScanPromise,
    safeQuery(
      "projects",
      db
        .select({ id: projects.id })
        .from(projects)
        .where(eq(projects.userId, user.id)),
      [],
    ),
    safeQuery(
      "checkouts",
      db
        .select({
          tier: checkoutConsents.tier,
          stripeCheckoutSessionId: checkoutConsents.stripeCheckoutSessionId,
          createdAt: checkoutConsents.createdAt,
        })
        .from(checkoutConsents)
        .where(eq(checkoutConsents.userId, user.id))
        .orderBy(desc(checkoutConsents.createdAt))
        .limit(RECENT_CHECKOUTS_LIMIT),
      [],
    ),
    safeQuery(
      "recentScans",
      db
        .select({
          id: scans.id,
          domain: scans.normalizedDomain,
          status: scans.status,
          agentReadabilityScore: scans.agentReadabilityScore,
          metadataIntegrityScore: scans.metadataIntegrityScore,
          errorMessage: scans.errorMessage,
          deepUnlocked: scans.deepUnlocked,
          createdAt: scans.createdAt,
        })
        .from(scans)
        .where(eq(scans.userId, user.id))
        .orderBy(desc(scans.createdAt))
        .limit(RECENT_SCANS_LIMIT),
      [],
    ),
    safeQuery(
      "priorTickets",
      db
        .select({
          ticketCode: supportTickets.ticketCode,
          category: supportTickets.category,
          status: supportTickets.status,
          subject: supportTickets.subject,
          createdAt: supportTickets.createdAt,
        })
        .from(supportTickets)
        .where(
          params.currentTicketId
            ? and(
                eq(supportTickets.userId, user.id),
                ne(supportTickets.id, params.currentTicketId),
              )
            : eq(supportTickets.userId, user.id),
        )
        .orderBy(desc(supportTickets.createdAt))
        .limit(PRIOR_TICKETS_LIMIT),
      [],
    ),
    safeQuery(
      "cancellations",
      db
        .select({
          terminationType: cancellationRequests.terminationType,
          status: cancellationRequests.status,
          effectiveEndDate: cancellationRequests.effectiveEndDate,
          requestedEndDate: cancellationRequests.requestedEndDate,
          createdAt: cancellationRequests.createdAt,
        })
        .from(cancellationRequests)
        .where(eq(cancellationRequests.userId, user.id))
        .orderBy(desc(cancellationRequests.createdAt))
        .limit(1),
      [],
    ),
  ]);

  const account: SupportTriageAccount = {
    createdAtIso: toIso(user.createdAt) ?? new Date().toISOString(),
    lastLoginAtIso: toIso(user.lastLoginAt),
    plan: user.plan,
    auditPassCredits: user.auditPassCredits ?? 0,
    subscriptionStatus: user.stripeSubscriptionStatus ?? null,
    subscriptionPeriodEndIso: toIso(user.subscriptionCurrentPeriodEnd),
    cancelAtPeriodEnd: Boolean(user.cancelAtPeriodEnd),
    monitoredDomainsCount: monitoredProjects.length,
    stripeMode,
    stripeCustomerId: user.stripeCustomerId ?? null,
    stripeCustomerUrl: buildStripeCustomerDashboardUrl(
      user.stripeCustomerId,
      stripeMode,
    ),
    stripeSubscriptionId: user.stripeSubscriptionId ?? null,
    stripeSubscriptionUrl: buildStripeSubscriptionDashboardUrl(
      user.stripeSubscriptionId,
      stripeMode,
    ),
  };

  const recentCheckouts: SupportTriageCheckout[] = checkoutRows.map((row) => ({
    tier: row.tier as PaidTier,
    tierLabel: formatPaidTierLabel(row.tier as PaidTier),
    createdAtIso: row.createdAt.toISOString(),
    stripeSessionId: row.stripeCheckoutSessionId ?? null,
    stripeSessionUrl: buildStripeCheckoutSearchUrl(
      row.stripeCheckoutSessionId,
      stripeMode,
    ),
  }));

  const recentScans: SupportTriageScanSummary[] = recentScanRows.map((row) => ({
    id: row.id,
    domain: row.domain,
    status: row.status as ScanStatus,
    agentReadabilityScore: row.agentReadabilityScore ?? null,
    metadataIntegrityScore: row.metadataIntegrityScore ?? null,
    errorMessage: truncateTriageText(row.errorMessage, 140),
    deepUnlocked: row.deepUnlocked,
    createdAtIso: row.createdAt.toISOString(),
    reportUrl: buildScanReportUrl(row.id),
  }));

  const priorTickets: SupportTriagePriorTicket[] = priorTicketRows.map((row) => ({
    ticketCode: row.ticketCode,
    category: row.category,
    status: row.status,
    subject: truncateTriageText(row.subject, 100) ?? row.subject,
    createdAtIso: row.createdAt.toISOString(),
  }));

  const latestCancelRow = cancellationRows[0];
  const latestCancellation: SupportTriageCancellation | null = latestCancelRow
    ? {
        terminationType: latestCancelRow.terminationType,
        status: latestCancelRow.status,
        effectiveEndDateIso: latestCancelRow.effectiveEndDate
          ? latestCancelRow.effectiveEndDate.toISOString()
          : null,
        requestedEndDate: latestCancelRow.requestedEndDate ?? null,
        createdAtIso: latestCancelRow.createdAt.toISOString(),
      }
    : null;

  return {
    sessionVerified: true,
    unverifiedAccountMatch: null,
    priorityReasons,
    account,
    recentCheckouts,
    affectedScan,
    recentScans,
    priorTickets,
    latestCancellation,
    assistant,
    origin,
  };
}
