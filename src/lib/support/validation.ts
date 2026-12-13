import { randomBytes } from "node:crypto";
import { z } from "zod";
import type {
  SupportAccountTier,
  SupportTicketCategory,
  SupportTicketPriority,
} from "@/db/schema";

export const SUPPORT_CATEGORY_IDS = [
  "billing",
  "cancellation",
  "auth",
  "scanner",
  "integration",
  "agency",
  "privacy",
  "other",
] as const satisfies readonly SupportTicketCategory[];

export interface SupportCategoryMeta {
  id: SupportTicketCategory;
  label: string;
  shortLabel: string;
  description: string;
  placeholderSubject: string;
}

export const SUPPORT_CATEGORIES: readonly SupportCategoryMeta[] = [
  {
    id: "billing",
    label: "Billing, Invoices & Pricing",
    shortLabel: "Billing & Invoices",
    description:
      "Stripe PDF invoices (§ 19 UStG), missing unlocks, payment methods, or upgrading between Pass and Pro.",
    placeholderSubject: "e.g. Invoice download or Headless Kit Pass unlocks",
  },
  {
    id: "cancellation",
    label: "Cancellation & Withdrawal (§ 312k / § 356 BGB)",
    shortLabel: "Cancel & Withdrawal",
    description:
      "Pro Continuous subscription cancellation, confirmation receipts, or statutory withdrawal questions.",
    placeholderSubject: "e.g. Pro Continuous cancellation or withdrawal inquiry",
  },
  {
    id: "auth",
    label: "Sign-In, 6-Digit OTP & Account",
    shortLabel: "Sign-In & OTP",
    description:
      "Missing verification codes, email deliverability, or claiming anonymous scans into your account.",
    placeholderSubject: "e.g. 6-digit OTP email did not arrive",
  },
  {
    id: "scanner",
    label: "Scanner Error, WAF, TLS or Score Audit",
    shortLabel: "Scanner & Scores",
    description:
      "Failed scans (TLS/EPROTO, 403/WAF, timeout, SSRF block), SSR hydration gaps, or rescan cache questions.",
    placeholderSubject: "e.g. Scan failed with TLS / 403 error on my domain",
  },
  {
    id: "integration",
    label: "Headless Kit ZIP, Hosted MCP & CI/CD API",
    shortLabel: "Kit, MCP & API",
    description:
      "Deploying the 10-file Headless Kit, connecting Hosted MCP (/api/surface/<domain>/mcp), or API keys.",
    placeholderSubject: "e.g. Connecting Hosted MCP server in Claude / Cursor",
  },
  {
    id: "agency",
    label: "Agency & Custom B2B (> 5 Domains)",
    shortLabel: "Agency & B2B",
    description:
      "Monitoring more than 5 domains, agency portfolios, or custom invoicing / SLA arrangements.",
    placeholderSubject: "e.g. Custom B2B plan for 15 client domains",
  },
  {
    id: "privacy",
    label: "Privacy, GDPR / DSGVO & Security",
    shortLabel: "Privacy & GDPR",
    description:
      "Art. 15–21 GDPR data requests, account deletion, security disclosure, or sub-processor questions.",
    placeholderSubject: "e.g. GDPR data export or account deletion request",
  },
  {
    id: "other",
    label: "Other Product Question or Feedback",
    shortLabel: "Other",
    description:
      "Anything else not covered by the Self-Service Assistant or documentation.",
    placeholderSubject: "Brief summary of how we can help",
  },
] as const;

export function getSupportCategoryMeta(
  id: SupportTicketCategory,
): SupportCategoryMeta {
  return (
    SUPPORT_CATEGORIES.find((item) => item.id === id) ??
    SUPPORT_CATEGORIES[SUPPORT_CATEGORIES.length - 1]!
  );
}

/**
 * Strips CR, LF, and ASCII control characters to prevent email header injection.
 */
export function sanitizeEmailHeader(value: string): string {
  return value
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Validates and normalizes an internal Parsory route path (e.g. `/pricing`, `/scan/abc`).
 * Drops external URLs, protocol-relative paths, query strings, and fragments so tokens
 * or sensitive query parameters never enter ticket triage context.
 */
export function sanitizeInternalPath(value: string | null | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return undefined;
  }
  const pathOnly = trimmed.split(/[?#]/, 1)[0] ?? "";
  if (pathOnly.length === 0 || pathOnly.length > 120) return undefined;
  if (!/^\/[A-Za-z0-9/_.-]*$/.test(pathOnly)) return undefined;
  return pathOnly;
}

export const supportTicketSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address.")
    .max(254, "Email address is too long."),
  category: z.enum(SUPPORT_CATEGORY_IDS),
  subject: z
    .string()
    .transform((v) => sanitizeEmailHeader(v))
    .pipe(
      z
        .string()
        .min(4, "Please enter a brief subject (at least 4 characters).")
        .max(140, "Subject must be 140 characters or fewer."),
    ),
  message: z
    .string()
    .trim()
    .min(15, "Please describe your question or issue (at least 15 characters).")
    .max(4000, "Message must be 4,000 characters or fewer."),
  domainOrUrl: z
    .string()
    .trim()
    .max(255, "Domain or URL must be 255 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? sanitizeEmailHeader(v) : undefined)),
  scanId: z
    .string()
    .trim()
    .max(100, "Scan ID must be 100 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? sanitizeEmailHeader(v) : undefined)),
  assistantTopicId: z
    .string()
    .trim()
    .max(64)
    .optional()
    .transform((v) => (v && v.length > 0 ? sanitizeEmailHeader(v) : undefined)),
  assistantQuery: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => {
      if (!v) return undefined;
      const cleaned = sanitizeEmailHeader(v).slice(0, 300);
      return cleaned.length > 0 ? cleaned : undefined;
    }),
  sourcePath: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((v) => sanitizeInternalPath(v)),
  locale: z.enum(["en", "de"]).optional().default("en"),
  privacyAccepted: z.literal(true, {
    error:
      "Please tick the GDPR & US email transfer consent box (Art. 49(1)(a) GDPR) before submitting.",
  }),
  /** Hidden anti-spam honeypot field — humans never fill this. */
  website: z.string().max(200).optional().default(""),
});

export type SupportTicketInput = z.infer<typeof supportTicketSchema>;

const TICKET_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/**
 * Generates an unambiguous, collision-resistant human-readable ticket code:
 * `PRS-YYYYMMDD-XXXX` (e.g. `PRS-20261209-K7M4`).
 */
export function generateSupportTicketCode(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const bytes = randomBytes(4);
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += TICKET_ALPHABET[bytes[i]! % TICKET_ALPHABET.length];
  }
  return `PRS-${y}${m}${d}-${suffix}`;
}

export function describePriorityReasons(
  category: SupportTicketCategory,
  accountTier: SupportAccountTier,
): string[] {
  const reasons: string[] = [];
  if (category === "billing") {
    reasons.push("Billing & Invoices category");
  }
  if (category === "cancellation") {
    reasons.push("Statutory cancellation (§ 312k BGB)");
  }
  if (category === "privacy") {
    reasons.push("Privacy / GDPR request");
  }
  if (accountTier === "pro") {
    reasons.push("Pro Continuous subscriber");
  }
  return reasons;
}

export function resolveSupportPriority(
  category: SupportTicketCategory,
  accountTier: SupportAccountTier,
): SupportTicketPriority {
  return describePriorityReasons(category, accountTier).length > 0
    ? "high"
    : "normal";
}

export function resolveAccountTierFromUser(
  user:
    | { plan: "free" | "pro"; auditPassCredits?: number | null }
    | null
    | undefined,
): SupportAccountTier {
  if (!user) return "anonymous";
  if (user.plan === "pro") return "pro";
  if ((user.auditPassCredits ?? 0) > 0) return "pass";
  return "free";
}
