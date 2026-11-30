import type {
  AiBotPolicy,
  ContentSignals,
  DomTreeNode,
  EntityItem,
  MachineOutputJson,
  MetadataChecks,
  ScanCheck,
} from "@/types/scan";

export interface ParseStageOutput {
  requestedUrl: string;
  finalUrl: string;
  normalizedDomain: string;
  httpStatus: number;
  ttfbMs: number;
  responseHeaders: Record<string, string>;
  rawHtml: string;
  rawTextLength: number;
  wafOrChallengeDetected: boolean;
  supportsMarkdownAccept: boolean;
  xRobotsTag: string | null;
  robotsTxt: string | null;
  robotsPolicies: AiBotPolicy[];
  llmsTxt: string | null;
  hasLlmsFullTxt: boolean;
  hasSitemapXml: boolean;
  hasMcpManifest: boolean;
  hasOpenApiSpec: boolean;
}

export interface PerceiveStageOutput {
  renderedHtml: string;
  renderedText: string;
  renderedTextLength: number;
  nodeCount: number;
  domTree: DomTreeNode;
  playwrightFallbackUsed: boolean;
  blockedSubrequests: number;
}

export interface AnalyzeStageOutput {
  agentReadabilityScore: number;
  metadataIntegrityScore: number;
  checks: ScanCheck[];
  metadataChecks: MetadataChecks;
  entities: EntityItem[];
  contentSignals: ContentSignals;
  machineOutputJson: MachineOutputJson;
  generatedLlmsTxt: string;
}

export interface FullScanExecutionOutput extends AnalyzeStageOutput {
  finalUrl: string;
  nodeCount: number;
  durationMs: number;
  domTree: DomTreeNode;
}
