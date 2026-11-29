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
} from "@/types/scan";

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    plan: text("plan").$type<"free" | "pro">().notNull().default("free"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  },
  (table) => [uniqueIndex("users_email_unique_idx").on(table.email)],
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

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
export type OtpCodeRow = typeof otpCodes.$inferSelect;
export type SessionRow = typeof sessions.$inferSelect;
export type ScanRow = typeof scans.$inferSelect;
export type NewScanRow = typeof scans.$inferInsert;
export type ProjectRow = typeof projects.$inferSelect;
export type ApiKeyRow = typeof apiKeys.$inferSelect;
