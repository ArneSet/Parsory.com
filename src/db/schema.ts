import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type {
  ScanCheck,
  MetadataChecks,
  DomTreeNode,
  EntityItem,
  ContentSignals,
  MachineOutputJson,
  ScanStatus,
  FilterMode,
  SubscriptionStatus,
  PaidTier,
} from "@/types/scan";

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    plan: text("plan").$type<"free" | "pro">().notNull().default("free"),
    stripeCustomerId: text("stripe_customer_id"),
    stripeSubscriptionId: text("stripe_subscription_id"),
    stripeSubscriptionStatus: text("stripe_subscription_status").$type<SubscriptionStatus | null>(),
    subscriptionCurrentPeriodEnd: timestamp("subscription_current_period_end", {
      withTimezone: true,
    }),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    auditPassCredits: integer("audit_pass_credits").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("users_email_unique_idx").on(table.email),
    uniqueIndex("users_stripe_customer_unique_idx").on(table.stripeCustomerId),
  ],
);

export const otpCodes = pgTable(
  "otp_codes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("otp_codes_email_created_idx").on(table.email, table.createdAt),
    index("otp_codes_expires_idx").on(table.expiresAt),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_unique_idx").on(table.tokenHash),
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_expires_idx").on(table.expiresAt),
  ],
);

export const scans = pgTable(
  "scans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    anonToken: text("anon_token"),
    targetUrl: text("target_url").notNull(),
    normalizedDomain: text("normalized_domain").notNull(),
    status: text("status").$type<ScanStatus>().notNull().default("queued"),
    filterMode: text("filter_mode").$type<FilterMode>().notNull().default("full"),
    agentReadabilityScore: integer("agent_readability_score"),
    metadataIntegrityScore: integer("metadata_integrity_score"),
    nodeCount: integer("node_count"),
    durationMs: integer("duration_ms"),
    errorMessage: text("error_message"),
    checks: jsonb("checks").$type<ScanCheck[]>(),
    metadataChecks: jsonb("metadata_checks").$type<MetadataChecks>(),
    domTree: jsonb("dom_tree").$type<DomTreeNode>(),
    entities: jsonb("entities").$type<EntityItem[]>(),
    contentSignals: jsonb("content_signals").$type<ContentSignals>(),
    machineOutputJson: jsonb("machine_output_json").$type<MachineOutputJson>(),
    generatedLlmsTxt: text("generated_llms_txt"),
    isPublic: boolean("is_public").notNull().default(true),
    deepUnlocked: boolean("deep_unlocked").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    index("scans_user_id_created_idx").on(table.userId, table.createdAt),
    index("scans_anon_token_idx").on(table.anonToken),
    index("scans_domain_status_created_idx").on(
      table.normalizedDomain,
      table.status,
      table.createdAt,
    ),
    index("scans_public_created_idx").on(table.isPublic, table.createdAt),
  ],
);

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    domain: text("domain").notNull(),
    rootUrl: text("root_url").notNull(),
    scanFrequency: text("scan_frequency")
      .$type<"manual" | "weekly">()
      .notNull()
      .default("manual"),
    lastScanId: uuid("last_scan_id").references(() => scans.id, {
      onDelete: "set null",
    }),
    lastScore: integer("last_score"),
    alertEmailEnabled: boolean("alert_email_enabled").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("projects_user_domain_unique_idx").on(table.userId, table.domain),
    index("projects_user_id_idx").on(table.userId),
  ],
);

export const apiKeys = pgTable(
  "api_keys",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    keyPrefix: text("key_prefix").notNull(),
    keyHash: text("key_hash").notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("api_keys_key_hash_unique_idx").on(table.keyHash),
    index("api_keys_user_id_idx").on(table.userId),
  ],
);

/**
 * Immutable B2C digital execution & withdrawal waiver consent trail
 * (§ 356 Abs. 4 & Abs. 5 BGB, § 312j Abs. 3 BGB).
 */
export const checkoutConsents = pgTable(
  "checkout_consents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    tier: text("tier").$type<PaidTier>().notNull(),
    policyVersion: text("policy_version").notNull(),
    withdrawalWaiverAcceptedAt: timestamp("withdrawal_waiver_accepted_at", {
      withTimezone: true,
    }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    stripeCheckoutSessionId: text("stripe_checkout_session_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("checkout_consents_user_id_idx").on(table.userId, table.createdAt),
    index("checkout_consents_session_idx").on(table.stripeCheckoutSessionId),
  ],
);

/**
 * Strict idempotency guard for Stripe webhooks keyed by Stripe event.id.
 */
export const processedStripeEvents = pgTable("processed_stripe_events", {
  eventId: text("event_id").primaryKey(),
  eventType: text("event_type").notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Immutable audit log for German § 312k BGB 2-step cancellation submissions.
 */
export const cancellationRequests = pgTable(
  "cancellation_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    stripeSubscriptionId: text("stripe_subscription_id"),
    reference: text("reference"),
    terminationType: text("termination_type")
      .$type<"ordinary" | "extraordinary">()
      .notNull(),
    requestedEndDate: text("requested_end_date"),
    reason: text("reason"),
    status: text("status")
      .$type<"scheduled" | "flagged_extraordinary" | "recorded">()
      .notNull(),
    effectiveEndDate: timestamp("effective_end_date", { withTimezone: true }),
    confirmationEmailSentAt: timestamp("confirmation_email_sent_at", {
      withTimezone: true,
    }),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("cancellation_requests_email_idx").on(table.email, table.createdAt),
    index("cancellation_requests_user_id_idx").on(table.userId),
  ],
);

export type SupportTicketCategory =
  | "billing"
  | "cancellation"
  | "auth"
  | "scanner"
  | "integration"
  | "agency"
  | "privacy"
  | "other";

export type SupportTicketPriority = "normal" | "high";
export type SupportTicketStatus = "open" | "answered" | "resolved";
export type SupportAccountTier = "anonymous" | "free" | "pass" | "pro";

/**
 * Structured customer support tickets escalated after Self-Service Assistant deflection.
 * Stores durable ticket codes (`PRS-YYYYMMDD-XXXX`) and Resend delivery timestamps.
 */
export const supportTickets = pgTable(
  "support_tickets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ticketCode: text("ticket_code").notNull(),
    email: text("email").notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    accountTier: text("account_tier")
      .$type<SupportAccountTier>()
      .notNull()
      .default("anonymous"),
    category: text("category").$type<SupportTicketCategory>().notNull(),
    priority: text("priority")
      .$type<SupportTicketPriority>()
      .notNull()
      .default("normal"),
    subject: text("subject").notNull(),
    message: text("message").notNull(),
    domainOrUrl: text("domain_or_url"),
    scanId: text("scan_id"),
    assistantTopicId: text("assistant_topic_id"),
    locale: text("locale").$type<"en" | "de">().notNull().default("en"),
    status: text("status")
      .$type<SupportTicketStatus>()
      .notNull()
      .default("open"),
    customerAckSentAt: timestamp("customer_ack_sent_at", {
      withTimezone: true,
    }),
    founderAlertSentAt: timestamp("founder_alert_sent_at", {
      withTimezone: true,
    }),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("support_tickets_code_unique_idx").on(table.ticketCode),
    index("support_tickets_email_created_idx").on(table.email, table.createdAt),
    index("support_tickets_status_created_idx").on(table.status, table.createdAt),
    index("support_tickets_user_id_idx").on(table.userId),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
export type OtpCodeRow = typeof otpCodes.$inferSelect;
export type SessionRow = typeof sessions.$inferSelect;
export type ScanRow = typeof scans.$inferSelect;
export type NewScanRow = typeof scans.$inferInsert;
export type ProjectRow = typeof projects.$inferSelect;
export type ApiKeyRow = typeof apiKeys.$inferSelect;
export type CheckoutConsentRow = typeof checkoutConsents.$inferSelect;
export type ProcessedStripeEventRow = typeof processedStripeEvents.$inferSelect;
export type CancellationRequestRow = typeof cancellationRequests.$inferSelect;
export type SupportTicketRow = typeof supportTickets.$inferSelect;
export type NewSupportTicketRow = typeof supportTickets.$inferInsert;
