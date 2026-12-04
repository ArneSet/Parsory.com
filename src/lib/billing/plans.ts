import { z } from "zod";
import { LEGAL_ENTITY } from "@/config/legal";
import type { PaidTier } from "@/types/scan";

export const AUDIT_PASS_CREDITS_GRANT = 5;
export const FREE_MAX_MONITORED_DOMAINS = 1;
export const PRO_MAX_MONITORED_DOMAINS = 5;

export interface PlanDefinition {
  id: "free" | PaidTier;
  name: string;
  tagline: string;
  priceEur: number;
  priceDisplay: string;
  priceDisplayDe: string;
  billingLabel: string;
  billingLabelDe: string;
  stripeMode: "free" | "payment" | "subscription";
  highlight?: boolean;
  ctaLabel: string;
  features: readonly string[];
}

export const COMMERCIAL_PLANS: readonly PlanDefinition[] = [
  {
    id: "free",
    name: "Free Tier",
    tagline: "Instant public URL perception audit with zero signup friction.",
    priceEur: 0,
    priceDisplay: "0 €",
    priceDisplayDe: "0,00 €",
    billingLabel: "No account required",
    billingLabelDe: "Kostenlos · kein Konto nötig",
    stripeMode: "free",
    ctaLabel: "Scan a URL free",
    features: [
      "Instant 0–100 Agent Readability & Metadata scores",
      "SSR vs. hydrated DOM retention diagnostics",
      "AI crawler policy matrix (GPTBot, ClaudeBot, PerplexityBot)",
      "Top perception blockers & semantic DOM map",
      "IP rate-limited public scans (no login required)",
    ],
  },
  {
    id: "audit_pass",
    name: "Deep Audit Pass",
    tagline: "One-time pack of 5 deep-scan credits. Zero recurring subscription.",
    priceEur: 8.99,
    priceDisplay: "8.99 €",
    priceDisplayDe: "8,99 €",
    billingLabel: "One-time payment · 5 credits",
    billingLabelDe: "Einmalzahlung · 5 Deep-Scan-Credits",
    stripeMode: "payment",
    ctaLabel: "Get Deep Audit Pass",
    features: [
      "5 full deep-scan unlocks on your account",
      "Downloadable SHA-256 verified Fix-Pack ZIP per unlocked report",
      "Full llms.txt & Raw JSON copy + Schema.org JSON-LD blueprints",
      "All check remediation playbooks, AI-IDE prompt & robots patch",
      "Automatic GoBD / § 19 UStG PDF invoice via Stripe",
    ],
  },
  {
    id: "pro_monthly",
    name: "Pro Continuous",
    tagline: "Unlimited deep audits, workspace monitoring, and CI/CD API access.",
    priceEur: 18.95,
    priceDisplay: "18.95 €",
    priceDisplayDe: "18,95 €",
    billingLabel: "per month · cancel anytime",
    billingLabelDe: "pro Monat · monatlich kündbar",
    stripeMode: "subscription",
    highlight: true,
    ctaLabel: "Start Pro Continuous",
    features: [
      "Unlimited deep scans & Fix-Pack ZIP downloads",
      "Up to 5 continuously monitored domains (weekly drift checks)",
      "Programmatic API keys (POST /api/v1/scan) for CI/CD gates",
      "Priority rate limits & private scan support",
      "1-click Stripe Billing Portal & § 312k BGB cancellation",
    ],
  },
] as const;

export function getPaidPlanDefinition(tier: PaidTier): PlanDefinition {
  const plan = COMMERCIAL_PLANS.find((item) => item.id === tier);
  if (!plan) {
    throw new Error(`Unknown paid tier: ${tier}`);
  }
  return plan;
}

export const checkoutRequestSchema = z.object({
  tier: z.enum(["audit_pass", "pro_monthly"]),
  withdrawalWaiverAccepted: z.literal(true, {
    error:
      "You must expressly request immediate digital execution and confirm the § 356 Abs. 4/5 BGB withdrawal waiver before proceeding.",
  }),
  returnPath: z
    .string()
    .trim()
    .max(256)
    .optional()
    .refine(
      (val) => !val || (val.startsWith("/") && !val.startsWith("//")),
      "Invalid return path.",
    ),
  returnScanId: z.string().uuid().optional(),
});

export type CheckoutRequestInput = z.infer<typeof checkoutRequestSchema>;

export const cancellationRequestSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email("Bitte geben Sie eine gültige E-Mail-Adresse ein / Enter a valid email address.")
      .max(254)
      .transform((v) => v.toLowerCase()),
    reference: z.string().trim().max(120).optional().default(""),
    terminationType: z.enum(["ordinary", "extraordinary"]),
    requestedEndDate: z
      .string()
      .trim()
      .max(32)
      .optional()
      .default("")
      .refine(
        (v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v),
        "Date must use YYYY-MM-DD format.",
      ),
    reason: z.string().trim().max(1200).optional().default(""),
    confirmed: z.literal(true, {
      error: "Please confirm your cancellation in Step 2 before submitting.",
    }),
  })
  .superRefine((data, ctx) => {
    if (data.terminationType === "extraordinary" && data.reason.trim().length < 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message:
          "Bei einer außerordentlichen Kündigung bitte den wichtigen Grund kurz angeben (mind. 10 Zeichen) / Please briefly state the reason for extraordinary termination.",
      });
    }
  });

export type CancellationRequestInput = z.infer<typeof cancellationRequestSchema>;

export const VAT_NOTICE_BILINGUAL = LEGAL_ENTITY.vatNoticeBilingual;
