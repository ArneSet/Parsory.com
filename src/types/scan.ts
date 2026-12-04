/**
 * Shared Phase 1 <-> Phase 2 TypeScript Contracts for Parsory.
 *
 * Phase 2 (Claude Fable 5.2) consumes these exact types across UI components,
 * hooks, and WebGL visualizations without changing any API route or DB schema.
 */

export type ScanStatus =
  | "queued"
  | "parse"
  | "perceive"
  | "analyze"
  | "signalize"
  | "completed"
  | "failed";

export type PipelineStage = "parse" | "perceive" | "analyze" | "signalize";

export type FilterMode = "full" | "dom" | "signals" | "agent";

export type CheckStatus = "pass" | "warn" | "fail";

export type CheckCategory =
  | "discovery"
  | "rendering"
  | "semantics"
  | "metadata"
  | "signals";

export interface ScanCheck {
  id: string;
  label: string;
  category: CheckCategory;
  score: number;
  maxScore: number;
  status: CheckStatus;
  summary: string;
  fixHint: string;
  /** True when the detailed fix playbook is redacted server-side for free viewers. */
  fixLocked?: boolean;
}

export interface FixPackManifestEntry {
  filename: string;
  purpose: string;
  bytes: number;
}

export interface ReportAccessState {
  unlocked: boolean;
  /** Single highest-impact check whose fixHint stays open for free as competence proof. */
  freePreviewFixId: string | null;
  lockedFixCount: number;
  llmsPreviewLineCount: number;
  llmsTotalLines: number;
  llmsTotalBytes: number;
  kitManifest: FixPackManifestEntry[];
}

export interface MetadataChecks {
  title: boolean;
  canonicalUrl: boolean;
  openGraph: boolean;
  structuredData: boolean;
  details: Record<string, string | null>;
}

export interface DomTreeNode {
  tag: string;
  selector: string;
  role: string;
  nodeCount: number;
  tokenEstimate: number;
  children: DomTreeNode[];
}

export type EntityType =
  | "Organization"
  | "Product"
  | "Pricing"
  | "Schema"
  | "URL"
  | "Concept";

export interface EntityItem {
  type: EntityType;
  label: string;
  value?: string;
  verified: boolean;
}

export interface ContentSignals {
  textClarity: number;
  structure: number;
  semanticDensity: number;
  actionability: number;
}

export interface AiBotPolicy {
  bot: string;
  allowed: boolean;
  rule: string;
}

export interface PillarScores {
  /** 0-100: Raw HTTP vs. Chromium SSR retention, AI crawler policy & WAF/TTFB access */
  perception: number;
  /** 0-100: Schema.org JSON-LD, core metadata, semantic landmarks, headings & token density */
  structure: number;
  /** 0-100: /llms.txt, MCP Server Card, API Catalog, Markdown negotiation, Content-Signal & callable actions */
  operability: number;
}

export type DetectedStack =
  | "nextjs"
  | "react-spa"
  | "astro"
  | "shopify"
  | "wordpress"
  | "static-html"
  | "unknown";

export interface ContentSignalPolicy {
  present: boolean;
  raw: string | null;
  search?: "yes" | "no";
  aiInput?: "yes" | "no";
  aiTrain?: "yes" | "no";
}

export interface OpenProtocolSignals {
  hasMcpServerCard: boolean;
  hasLegacyMcpJson: boolean;
  hasAgentCard: boolean;
  hasApiCatalog: boolean;
  hasAgentSkills: boolean;
  hasOpenApiSpec: boolean;
  hasAgentLinkHeaders: boolean;
  agentLinkRelations: string[];
  contentSignal: ContentSignalPolicy;
  hasWebMcp: boolean;
  hasPotentialActions: boolean;
  commerceProtocols: string[];
}

export interface DiscoveredRouteSummary {
  path: string;
  kind: "pricing" | "docs";
  status: number;
  title: string | null;
  hasPricingSignal: boolean;
  detectedPrice: string | null;
}

export interface DetectedCapability {
  kind:
    | "search"
    | "pricing"
    | "checkout"
    | "booking"
    | "contact"
    | "auth"
    | "docs"
    | "api";
  label: string;
  endpointOrHref?: string;
  /** True when backed by Schema.org PotentialAction, OpenAPI, MCP, WebMCP, or labeled semantic form. */
  machineCallable: boolean;
}

export interface GenerativeUiPreview {
  detectedStack: DetectedStack;
  before: {
    agentConfidence: "low" | "medium" | "high";
    visibleSummary: string;
    detectedPrice: string | null;
    callableActionsCount: number;
    blindSpots: string[];
  };
  after: {
    headline: string;
    verifiedPrice: string | null;
    suggestedTools: string[];
    bridgeSummary: string;
  };
}

export interface MachineOutputJson {
  parsoryVersion: string;
  scannedAt: string;
  url: string;
  domain: string;
  title: string | null;
  description: string | null;
  canonicalUrl: string | null;
  language: string | null;
  scores: {
    agentReadability: number;
    metadataIntegrity: number;
  };
  pillars?: PillarScores;
  detectedStack?: DetectedStack;
  openProtocols?: OpenProtocolSignals;
  discoveredRoutes?: DiscoveredRouteSummary[];
  capabilities?: DetectedCapability[];
  generativeUiPreview?: GenerativeUiPreview;
  signals: ContentSignals;
  telemetry: {
    ttfbMs: number;
    httpStatus: number;
    nodeCount: number;
    tokenEstimate: number;
    rawTextLength: number;
    renderedTextLength: number;
    ssrRetentionRatio: number;
    wafOrChallengeDetected: boolean;
    supportsMarkdownAccept: boolean;
    hasLlmsTxt: boolean;
    hasLlmsFullTxt: boolean;
    hasSitemapXml: boolean;
    hasAgentManifest: boolean;
    hasMcpServerCard?: boolean;
    hasAgentCard?: boolean;
    hasApiCatalog?: boolean;
    hasAgentSkills?: boolean;
    hasAgentLinkHeaders?: boolean;
    hasContentSignal?: boolean;
    hasPotentialActions?: boolean;
    hasWebMcp?: boolean;
  };
  aiCrawlerPolicy: AiBotPolicy[];
  entities: EntityItem[];
  schemaTypes: string[];
  headings: Array<{ level: number; text: string }>;
  keyLinks: Array<{ label: string; href: string }>;
  summaryExcerpt: string;
}

export type PaidTier = "audit_pass" | "pro_monthly";

export type SubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "unpaid";

export interface ScanResult {
  id: string;
  userId: string | null;
  targetUrl: string;
  normalizedDomain: string;
  status: ScanStatus;
  filterMode: FilterMode;
  agentReadabilityScore: number | null;
  metadataIntegrityScore: number | null;
  nodeCount: number | null;
  durationMs: number | null;
  errorMessage: string | null;
  checks: ScanCheck[] | null;
  metadataChecks: MetadataChecks | null;
  domTree: DomTreeNode | null;
  entities: EntityItem[] | null;
  contentSignals: ContentSignals | null;
  machineOutputJson: MachineOutputJson | null;
  generatedLlmsTxt: string | null;
  isPublic: boolean;
  deepUnlocked?: boolean;
  reportAccess?: ReportAccessState;
  createdAt: string;
  completedAt: string | null;
}

export interface ScanStreamEvent {
  scanId: string;
  status: ScanStatus;
  stage?: PipelineStage;
  progress: number;
  message: string;
  timestamp: string;
  errorMessage?: string | null;
}

export interface UserProfile {
  id: string;
  email: string;
  plan: "free" | "pro";
  auditPassCredits?: number;
  stripeSubscriptionStatus?: SubscriptionStatus | null;
  subscriptionCurrentPeriodEnd?: string | null;
  cancelAtPeriodEnd?: boolean;
  hasStripeCustomer?: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface ProjectSummary {
  id: string;
  domain: string;
  rootUrl: string;
  scanFrequency: "manual" | "weekly";
  lastScanId: string | null;
  lastScore: number | null;
  alertEmailEnabled: boolean;
  createdAt: string;
}

export interface ApiKeySummary {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export const PIPELINE_STAGES: Array<{
  id: PipelineStage;
  label: string;
  description: string;
}> = [
  {
    id: "parse",
    label: "Parse",
    description: "Fetching raw HTTP, robots.txt AI policies, llms.txt & discovery manifests",
  },
  {
    id: "perceive",
    label: "Perceive",
    description: "Rendering hydrated DOM in sandboxed Chromium & measuring SSR retention",
  },
  {
    id: "analyze",
    label: "Analyze",
    description: "Scoring 10 deterministic checks, Schema.org, entities & semantic density",
  },
  {
    id: "signalize",
    label: "Signalize",
    description: "Synthesizing machine-readable JSON & deployment-ready llms.txt",
  },
];

export const FILTER_MODES: Array<{
  id: FilterMode;
  label: string;
  shortLabel: string;
}> = [
  { id: "full", label: "Full Analysis", shortLabel: "Full Analysis" },
  { id: "dom", label: "DOM & Structure", shortLabel: "DOM & Structure" },
  { id: "signals", label: "Content Signals", shortLabel: "Content Signals" },
  { id: "agent", label: "Agent View", shortLabel: "Agent View" },
];
