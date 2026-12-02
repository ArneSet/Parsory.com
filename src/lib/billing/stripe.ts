import Stripe from "stripe";
import { eq } from "drizzle-orm";
import { getVatId, LEGAL_ENTITY } from "@/config/legal";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { env } from "@/lib/env";
import type { PaidTier } from "@/types/scan";

let cachedClient: Stripe | null = null;
let cachedKey: string | null = null;

export class BillingConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BillingConfigurationError";
  }
}

export function getStripeClient(): Stripe {
  const key = env.stripeSecretKey;
  if (!key) {
    throw new BillingConfigurationError(
      "STRIPE_SECRET_KEY is not configured in this environment.",
    );
  }
  if (!cachedClient || cachedKey !== key) {
    cachedClient = new Stripe(key);
    cachedKey = key;
  }
  return cachedClient;
}

export function resolveStripePriceId(tier: PaidTier): string {
  const priceId =
    tier === "audit_pass" ? env.stripePriceAuditPass : env.stripePriceProMonthly;
  if (!priceId) {
    throw new BillingConfigurationError(
      tier === "audit_pass"
        ? "STRIPE_PRICE_AUDIT_PASS is not configured."
        : "STRIPE_PRICE_PRO_MONTHLY is not configured.",
    );
  }
  return priceId;
}

export function buildSupplierInvoiceCustomFields(): Array<{
  name: string;
  value: string;
}> {
  const fields: Array<{ name: string; value: string }> = [
    {
      name: "Supplier / Anbieter",
      value: `${LEGAL_ENTITY.ownerName}, ${LEGAL_ENTITY.street}, ${LEGAL_ENTITY.postalCode} ${LEGAL_ENTITY.city}`,
    },
    {
      name: "Tax / Steuerhinweis",
      value: "§ 19 UStG (0% USt.)",
    },
  ];

  const vatId = getVatId();
  if (vatId) {
    fields.push({
      name: "USt-IdNr. (§ 27a UStG)",
      value: vatId,
    });
  }

  return fields;
}

export async function ensureStripeCustomerForUser(params: {
  userId: string;
  email: string;
  existingCustomerId?: string | null;
}): Promise<string> {
  const stripe = getStripeClient();
  const customFields = buildSupplierInvoiceCustomFields();

  if (params.existingCustomerId) {
    try {
      const existing = await stripe.customers.retrieve(params.existingCustomerId);
      if (!existing.deleted) {
        await stripe.customers.update(params.existingCustomerId, {
          email: params.email,
          invoice_settings: {
            footer: LEGAL_ENTITY.invoiceVatFooter,
            custom_fields: customFields,
          },
          metadata: {
            userId: params.userId,
          },
        });
        return params.existingCustomerId;
      }
    } catch {
      // Customer ID no longer valid in this Stripe mode (e.g. test vs live switch) -> recreate
    }
  }

  const created = await stripe.customers.create({
    email: params.email,
    metadata: {
      userId: params.userId,
      product: LEGAL_ENTITY.domain,
    },
    invoice_settings: {
      footer: LEGAL_ENTITY.invoiceVatFooter,
      custom_fields: customFields,
    },
  });

  const db = getDb();
  await db
    .update(users)
    .set({ stripeCustomerId: created.id })
    .where(eq(users.id, params.userId));

  return created.id;
}
