import type { AiBotPolicy, ContentSignalPolicy } from "@/types/scan";

export const TRACKED_AI_BOTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ClaudeBot",
  "PerplexityBot",
  "Google-Extended",
] as const;

/**
 * Parses `Content-Signal` (and legacy `Content-Usage`) directives inside robots.txt,
 * e.g. `Content-Signal: search=yes, ai-input=yes, ai-train=no`.
 */
export function parseContentSignalPolicy(
  robotsTxt: string | null,
): ContentSignalPolicy {
  if (!robotsTxt || !robotsTxt.trim()) {
    return { present: false, raw: null };
  }

  for (const rawLine of robotsTxt.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const match = /^content-signal\s*:\s*(.+)$/i.exec(line);
    if (!match) continue;

    const raw = match[1]!.trim();
    const policy: ContentSignalPolicy = { present: true, raw };

    for (const part of raw.split(",")) {
      const [k, v] = part.split("=").map((s) => s.trim().toLowerCase());
      if (v !== "yes" && v !== "no") continue;
      if (k === "search") policy.search = v;
      if (k === "ai-input") policy.aiInput = v;
      if (k === "ai-train") policy.aiTrain = v;
    }

    return policy;
  }

  return { present: false, raw: null };
}

interface RuleGroup {
  agents: string[];
  rules: Array<{ type: "allow" | "disallow"; path: string }>;
}

function parseGroups(robotsTxt: string): RuleGroup[] {
  const groups: RuleGroup[] = [];
  let current: RuleGroup | null = null;
  let seenRuleInCurrent = false;

  const lines = robotsTxt.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;

    const directive = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (directive === "user-agent") {
      if (!current || seenRuleInCurrent) {
        current = { agents: [], rules: [] };
        groups.push(current);
        seenRuleInCurrent = false;
      }
      if (value) {
        current.agents.push(value.toLowerCase());
      }
    } else if ((directive === "disallow" || directive === "allow") && current) {
      seenRuleInCurrent = true;
      current.rules.push({ type: directive, path: value });
    }
  }

  return groups;
}

/**
 * Linear-time robots.txt wildcard matcher (* and trailing $) — immune to ReDoS.
 */
function pathMatchesRule(targetPath: string, rulePath: string): boolean {
  if (rulePath === "") return false;
  if (rulePath === "/") return targetPath.startsWith("/");

  const anchoredEnd = rulePath.endsWith("$");
  const pattern = anchoredEnd ? rulePath.slice(0, -1) : rulePath;

  let ti = 0;
  let pi = 0;
  let starIdx = -1;
  let matchIdx = 0;

  while (ti < targetPath.length) {
    if (pi < pattern.length && pattern[pi] === "*") {
      starIdx = pi++;
      matchIdx = ti;
    } else if (pi < pattern.length && pattern[pi] === targetPath[ti]) {
      ti++;
      pi++;
    } else if (!anchoredEnd && pi === pattern.length) {
      return true;
    } else if (starIdx !== -1) {
      pi = starIdx + 1;
      matchIdx++;
      ti = matchIdx;
    } else {
      return false;
    }
  }

  while (pi < pattern.length && pattern[pi] === "*") {
    pi++;
  }

  return pi === pattern.length;
}

function evaluateGroupForPath(
  group: RuleGroup,
  targetPath: string,
): { allowed: boolean; rule: string } {
  let bestMatch: { type: "allow" | "disallow"; path: string } | null = null;

  for (const rule of group.rules) {
    if (rule.path === "") {
      // Empty Disallow means allow all
      continue;
    }
    if (!pathMatchesRule(targetPath, rule.path)) continue;

    if (!bestMatch || rule.path.length > bestMatch.path.length) {
      bestMatch = rule;
    } else if (
      rule.path.length === bestMatch.path.length &&
      rule.type === "allow"
    ) {
      bestMatch = rule;
    }
  }

  if (!bestMatch) {
    return { allowed: true, rule: "Allow: / (implicit)" };
  }

  return {
    allowed: bestMatch.type === "allow",
    rule: `${bestMatch.type === "allow" ? "Allow" : "Disallow"}: ${bestMatch.path}`,
  };
}

export function evaluateRobotsAiPolicies(
  robotsTxt: string | null,
  targetPath = "/",
): AiBotPolicy[] {
  if (!robotsTxt || !robotsTxt.trim()) {
    return TRACKED_AI_BOTS.map((bot) => ({
      bot,
      allowed: true,
      rule: "No robots.txt restriction",
    }));
  }

  const groups = parseGroups(robotsTxt);
  const wildcardGroup = groups.find((g) => g.agents.includes("*")) ?? null;

  return TRACKED_AI_BOTS.map((bot) => {
    const lowerBot = bot.toLowerCase();
    const specificGroup =
      groups.find((g) => g.agents.includes(lowerBot)) ?? null;

    if (specificGroup) {
      const result = evaluateGroupForPath(specificGroup, targetPath);
      return {
        bot,
        allowed: result.allowed,
        rule: `${bot} -> ${result.rule}`,
      };
    }

    if (wildcardGroup) {
      const result = evaluateGroupForPath(wildcardGroup, targetPath);
      return {
        bot,
        allowed: result.allowed,
        rule: `* -> ${result.rule}`,
      };
    }

    return {
      bot,
      allowed: true,
      rule: "Allow: / (default)",
    };
  });
}
