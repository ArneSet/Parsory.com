import type {
  SupportAccountTier,
  SupportTicketCategory,
  SupportTicketStatus,
} from "@/db/schema";
import type {
  FilterMode,
  PaidTier,
  ScanStatus,
  SubscriptionStatus,
} from "@/types/scan";

/**
 * SessionStorage key used to pass the visitor's last Ask Parsory question from
 * the floating concierge popover onto `/support` without exposing user text in
 * URL query strings, browser history, or proxy access logs.
 */
export const SUPPORT_HANDOFF_QUERY_KEY = "parsory_support_handoff_query";

export type StripeDashboardMode = "test" | "live";

export interface SupportTriageAccount {
  createdAtIso: string;
  lastLoginAtIso: string | null;
  plan: "free" | "pro";
  auditPassCredits: number;
  subscriptionStatus: SubscriptionStatus | null;
  subscriptionPeriodEndIso: string | null;
  cancelAtPeriodEnd: boolean;
  monitoredDomainsCount: number;
  stripeMode: StripeDashboardMode | null;
  stripeCustomerId: string | null;
  stripeCustomerUrl: string | null;
  stripeSubscriptionId: string | null;
  stripeSubscriptionUrl: string | null;
}

export interface SupportTriageCheckout {
  tier: PaidTier;
  tierLabel: string;
  createdAtIso: string;
  stripeSessionId: string | null;
  stripeSessionUrl: string | null;
}

export interface SupportTriageScanDetail {
  id: string;
  domain: string;
  targetUrl: string;
  status: ScanStatus;
  filterMode: FilterMode;
  agentReadabilityScore: number | null;
  metadataIntegrityScore: number | null;
  errorMessage: string | null;
  durationMs: number | null;
  deepUnlocked: boolean;
  createdAtIso: string;
  completedAtIso: string | null;
  reportUrl: string;
}

export interface SupportTriageScanSummary {
  id: string;
  domain: string;
  status: ScanStatus;
  agentReadabilityScore: number | null;
  metadataIntegrityScore: number | null;
  errorMessage: string | null;
  deepUnlocked: boolean;
  createdAtIso: string;
  reportUrl: string;
}

export interface SupportTriagePriorTicket {
  ticketCode: string;
  category: SupportTicketCategory;
  status: SupportTicketStatus;
  subject: string;
  createdAtIso: string;
}

export interface SupportTriageCancellation {
  terminationType: "ordinary" | "extraordinary";
  status: "scheduled" | "flagged_extraordinary" | "recorded";
  effectiveEndDateIso: string | null;
  requestedEndDate: string | null;
  createdAtIso: string;
}

export interface SupportTriageAssistantContext {
  topicId: string | null;
  topicTitle: string | null;
  topicUrl: string | null;
  lastQuery: string | null;
}

export interface SupportTriageOrigin {
  sourcePath: string | null;
  locale: "en" | "de";
  /** Coarse, non-fingerprinting label (e.g. "Chrome · Windows"). Never a raw User-Agent or IP. */
  clientSummary: string | null;
}

/**
 * Data-minimized internal triage dossier attached to founder alert emails.
 *
 * GDPR / Security invariants (Art. 5(1)(c), Art. 32 & Art. 49(1)(a) GDPR):
 * - Raw IP addresses and raw User-Agent strings are NEVER included.
 * - Full account, billing, scan-history, ticket-history, and cancellation
 *   context is populated ONLY when `sessionVerified === true` (authenticated
 *   session owner). For unauthenticated guests, `account` stays `null` and
 *   only `unverifiedAccountMatch` (coarse tier flag, zero IDs) plus any
 *   visitor-owned anonymous `affectedScan` may appear.
 */
export interface SupportTriageContext {
  sessionVerified: boolean;
  /** Only populated when `sessionVerified === false` and the typed email exists in `users`. */
  unverifiedAccountMatch: SupportAccountTier | null;
  priorityReasons: string[];
  account: SupportTriageAccount | null;
  recentCheckouts: SupportTriageCheckout[];
  affectedScan: SupportTriageScanDetail | null;
  recentScans: SupportTriageScanSummary[];
  priorTickets: SupportTriagePriorTicket[];
  latestCancellation: SupportTriageCancellation | null;
  assistant: SupportTriageAssistantContext;
  origin: SupportTriageOrigin;
}

const STRIPE_CUSTOMER_RE = /^cus_[A-Za-z0-9]{4,64}$/;
const STRIPE_SUBSCRIPTION_RE = /^sub_[A-Za-z0-9]{4,64}$/;
const STRIPE_SESSION_RE = /^cs_(test|live)_[A-Za-z0-9]{8,128}$/;

export function resolveStripeDashboardMode(
  stripeSecretKey: string | null | undefined,
): StripeDashboardMode | null {
  const key = (stripeSecretKey ?? "").trim();
  if (key.startsWith("sk_live_")) return "live";
  if (key.startsWith("sk_test_")) return "test";
  return null;
}

function stripeBaseUrl(mode: StripeDashboardMode): string {
  return mode === "test"
    ? "https://dashboard.stripe.com/test"
    : "https://dashboard.stripe.com";
}

export function buildStripeCustomerDashboardUrl(
  customerId: string | null | undefined,
  mode: StripeDashboardMode | null,
): string | null {
  if (!mode || !customerId || !STRIPE_CUSTOMER_RE.test(customerId.trim())) {
    return null;
  }
  return `${stripeBaseUrl(mode)}/customers/${encodeURIComponent(customerId.trim())}`;
}

export function buildStripeSubscriptionDashboardUrl(
  subscriptionId: string | null | undefined,
  mode: StripeDashboardMode | null,
): string | null {
  if (!mode || !subscriptionId || !STRIPE_SUBSCRIPTION_RE.test(subscriptionId.trim())) {
    return null;
  }
  return `${stripeBaseUrl(mode)}/subscriptions/${encodeURIComponent(subscriptionId.trim())}`;
}

export function buildStripeCheckoutSearchUrl(
  sessionId: string | null | undefined,
  fallbackMode: StripeDashboardMode | null,
): string | null {
  if (!sessionId) return null;
  const trimmed = sessionId.trim();
  const match = STRIPE_SESSION_RE.exec(trimmed);
  if (!match) return null;
  const sessionMode: StripeDashboardMode =
    match[1] === "test" ? "test" : match[1] === "live" ? "live" : (fallbackMode ?? "live");
  return `${stripeBaseUrl(sessionMode)}/search?query=${encodeURIComponent(trimmed)}`;
}

export function formatPaidTierLabel(tier: PaidTier): string {
  return tier === "audit_pass"
    ? "Headless Kit Pass (8,99 €)"
    : "Pro Continuous (18,95 €/mo)";
}

export function formatDurationCompact(durationMs: number | null | undefined): string | null {
  if (durationMs == null || !Number.isFinite(durationMs) || durationMs < 0) {
    return null;
  }
  if (durationMs < 1000) return `${Math.round(durationMs)} ms`;
  return `${(durationMs / 1000).toFixed(1)} s`;
}

export function formatSubscriptionStatusLabel(
  status: SubscriptionStatus | null | undefined,
  cancelAtPeriodEnd: boolean,
): string {
  if (!status) return "No active subscription";
  const baseMap: Record<SubscriptionStatus, string> = {
    active: "Active",
    trialing: "Trialing",
    past_due: "Past due (payment failed)",
    canceled: "Canceled",
    unpaid: "Unpaid",
    incomplete: "Incomplete",
  };
  const label = baseMap[status] ?? status;
  return cancelAtPeriodEnd && (status === "active" || status === "trialing")
    ? `${label} (cancels at period end)`
    : label;
}

/**
 * Reduces a raw HTTP User-Agent string to a coarse, non-fingerprinting label
 * (browser family + OS family, zero version numbers or build identifiers) so
 * founder triage emails follow Art. 5(1)(c) GDPR data minimization.
 */
export function summarizeUserAgent(userAgent: string | null | undefined): string | null {
  const ua = (userAgent ?? "").trim();
  if (!ua) return null;

  let browser = "Browser";
  if (/Edg(?:A|iOS)?\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/SamsungBrowser\//i.test(ua)) browser = "Samsung Internet";
  else if (/Firefox\/|FxiOS\//i.test(ua)) browser = "Firefox";
  else if (/CriOS\/|Chrome\//i.test(ua) && !/Chromium\//i.test(ua)) browser = "Chrome";
  else if (/Safari\//i.test(ua) && !/Chrome\/|Chromium\//i.test(ua)) browser = "Safari";
  else if (/curl\/|node|undici|vitest|playwright/i.test(ua)) browser = "Automated client";

  let os = "Unknown OS";
  if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Windows NT/i.test(ua)) os = "Windows";
  else if (/Macintosh|Mac OS X/i.test(ua)) os = "macOS";
  else if (/CrOS/i.test(ua)) os = "ChromeOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  if (browser === "Browser" && os === "Unknown OS") return null;
  if (os === "Unknown OS") return browser;
  return `${browser} · ${os}`;
}

export function truncateTriageText(
  value: string | null | undefined,
  maxLength: number,
): string | null {
  const cleaned = (value ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
  if (!cleaned) return null;
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}
