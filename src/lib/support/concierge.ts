import type { SupportTicketCategory } from "@/db/schema";
import {
  getSupportTopicById,
  matchSupportQuery,
  normalizeSupportText,
  type SupportActionLink,
  type SupportTopic,
} from "./knowledge";

export interface ConciergeHistoryTurn {
  role: "user" | "assistant";
  text: string;
}

export interface ConciergeReply {
  text: string;
  locale: "en" | "de";
  source: "local" | "llm";
  kind: "conversation" | "domain" | "playbook" | "clarify" | "human";
  topic: SupportTopic | null;
  suggestedTopics: SupportTopic[];
  actions: SupportActionLink[];
  suggestedCategory: SupportTicketCategory;
  /** Only true when user explicitly asks for human support or after clarifying. */
  offerEscalation: boolean;
}

const GERMAN_MARKERS = [
  "hallo",
  "moin",
  "servus",
  "guten",
  "wie",
  "was",
  "warum",
  "wo",
  "kann",
  "koennen",
  "muss",
  "ich",
  "wir",
  "mein",
  "meine",
  "euer",
  "eure",
  "danke",
  "bitte",
  "hilfe",
  "geht",
  "gehts",
  "preis",
  "preise",
  "kosten",
  "rechnung",
  "kuendigen",
  "widerruf",
  "dsgvo",
  "funktioniert",
  "brauche",
  "habt",
  "gibt",
  "nicht",
  "oder",
  "und",
  "fuer",
];

export function detectReplyLocale(raw: string): "en" | "de" {
  if (/[äöüßÄÖÜ]/.test(raw)) return "de";
  const norm = normalizeSupportText(raw);
  const tokens = norm.split(" ");
  let deHits = 0;
  for (const tok of tokens) {
    if (GERMAN_MARKERS.includes(tok)) {
      deHits += 1;
    }
  }
  return deHits >= 1 ? "de" : "en";
}

function pickTopics(ids: readonly string[]): SupportTopic[] {
  return ids
    .map((id) => getSupportTopicById(id))
    .filter((t): t is SupportTopic => t !== null);
}

function extractDomainCandidate(raw: string): string | null {
  const urlMatch = raw.match(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/i);
  if (urlMatch?.[1]) {
    return urlMatch[1].toLowerCase().replace(/^www\./, "");
  }
  const bareMatch = raw.match(
    /\b([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|de|io|ai|dev|app|org|net|eu|co|uk|ch|at|shop|store|cloud|tech))\b/i,
  );
  if (bareMatch?.[1]) {
    const candidate = bareMatch[1].toLowerCase().replace(/^www\./, "");
    if (candidate !== "parsory.com" && candidate !== "example.com") {
      return candidate;
    }
  }
  return null;
}

function defaultTopicsForPath(pathname: string): SupportTopic[] {
  if (pathname.startsWith("/pricing")) {
    return pickTopics([
      "billing-plans-compare",
      "sales-sme-trades-non-technical",
      "sales-why-not-free-checkers",
    ]);
  }
  if (pathname.startsWith("/api-docs")) {
    return pickTopics([
      "integration-hosted-mcp",
      "integration-ci-api",
      "product-10-files-explained",
    ]);
  }
  if (pathname.startsWith("/dashboard")) {
    return pickTopics([
      "billing-invoices-vat",
      "integration-hosted-mcp",
      "cancel-subscription",
    ]);
  }
  return pickTopics([
    "sales-sme-trades-non-technical",
    "sales-what-is-parsory",
    "sales-second-door-no-rebuild",
  ]);
}

/**
 * Natural, warm, zero-cost conversational engine (EN + DE).
 * Handles smalltalk, greetings, identity, URL/domain pasting, typo-tolerant
 * product & support playbooks, and friendly clarifying questions — NEVER
 * dumping visitors onto a ticket form on minor deviations.
 */
export function buildLocalConciergeReply(
  rawQuery: string,
  pathname = "/",
): ConciergeReply {
  const trimmed = rawQuery.trim();
  const locale = detectReplyLocale(trimmed);
  const norm = normalizeSupportText(trimmed);
  const isDe = locale === "de";

  // 1. Explicit request to talk to a human / contact founder
  if (
    /\b(human|person|mensch|mitarbeiter|real person|talk to someone|contact support|support team|email you|e mail schreiben|kontakt|ansprechpartner|ticket)\b/.test(
      norm,
    )
  ) {
    return {
      text: isDe
        ? "Klar — am schnellsten helfe ich dir direkt hier im Chat. Falls dein Anliegen darüber nicht gelöst wird (z. B. kritischer Vorfall, Billing-Sonderfall oder Agency-Anfrage), kannst du im Support-Center ein getracktes Ticket eröffnen. Worum geht es genau?"
        : "Of course — the fastest way is right here in chat. If your issue still needs direct follow-up (such as an urgent incident, billing edge case, or custom agency request), you can open a tracked ticket in the Support Center. What can I help you with?",
      locale,
      source: "local",
      kind: "human",
      topic: null,
      suggestedTopics: pickTopics([
        "billing-invoices-vat",
        "agency-custom-b2b",
        "cancel-subscription",
      ]),
      actions: [
        {
          label: isDe ? "Support-Ticket eröffnen" : "Open Support Ticket",
          href: "/support?escalate=1#ticket-escalation",
          emphasis: "primary",
        },
      ],
      suggestedCategory: "other",
      offerEscalation: true,
    };
  }

  // 2. First check high-confidence product & support knowledge match BEFORE
  //    smalltalk so e.g. "Hi, how much is Pro?" answers the real question!
  const match = matchSupportQuery(trimmed);
  if (match.bestMatch && match.confidence === "high") {
    return {
      text: match.bestMatch.summary,
      locale,
      source: "local",
      kind: "playbook",
      topic: match.bestMatch,
      suggestedTopics: match.alternatives.slice(0, 3),
      actions: [...match.bestMatch.actions],
      suggestedCategory: match.suggestedCategory,
      offerEscalation: false,
    };
  }

  // 3. Domain / URL pasted into chat -> instant free scan invitation!
  const domain = extractDomainCandidate(trimmed);
  if (domain) {
    return {
      text: isDe
        ? `Sieht nach **${domain}** aus! Du kannst die Domain in 30 Sekunden komplett kostenlos (0 €, ohne Login) prüfen lassen — wir zeigen dir klar und ohne Fachchinesisch, ob ChatGPT & KI-Agenten deinen Betrieb heute überhaupt finden, plus den wichtigsten Top-Fix und eine einfache Schritt-für-Schritt-Umsetzung.`
        : `Looks like **${domain}**! You can run a free 0 € check right now (30 seconds, zero signup) — we'll show you in plain language what ChatGPT and AI agents currently see (or miss) on your site, plus your #1 fix and the easiest path to get set up.`,
      locale,
      source: "local",
      kind: "domain",
      topic: null,
      suggestedTopics: pickTopics([
        "sales-sme-trades-non-technical",
        "integration-kit-deploy",
        "sales-how-fast-results",
      ]),
      actions: [
        {
          label: isDe ? `${domain} kostenlos scannen` : `Scan ${domain} Free (0 €)`,
          href: "/",
          emphasis: "primary",
        },
        {
          label: isDe ? "Pass & Pro vergleichen" : "Compare Plans",
          href: "/pricing",
          emphasis: "secondary",
        },
      ],
      suggestedCategory: "scanner",
      offerEscalation: false,
    };
  }

  // 4. Medium-confidence playbook match
  if (match.bestMatch && match.confidence === "medium") {
    return {
      text: match.bestMatch.summary,
      locale,
      source: "local",
      kind: "playbook",
      topic: match.bestMatch,
      suggestedTopics: match.alternatives.slice(0, 3),
      actions: [...match.bestMatch.actions],
      suggestedCategory: match.suggestedCategory,
      offerEscalation: false,
    };
  }

  // 5. Warm conversational greetings / smalltalk ("how are you?", "hi", "hallo", "wie gehts?")
  if (
    /^(hi|hey|hello|yo|hola|hallo|moin|servus|guten tag|guten morgen|guten abend|good morning|good afternoon|good evening|na)\b/.test(
      norm,
    ) ||
    /\b(how are you|how r u|hows it going|how is it going|whats up|what s up|wie geht|wie gehts|alles klar|alles gut|was geht)\b/.test(
      norm,
    )
  ) {
    const askedWellbeing =
      /\b(how are you|how r u|hows it going|how is it going|wie geht|alles klar|alles gut)\b/.test(
        norm,
      );

    return {
      text: isDe
        ? askedWellbeing
          ? "Bestens — in Berlin laufen alle Systeme grün! Schön, dass du da bist. Bei uns bist du in guten Händen: Wir nehmen dir die ganze KI-Technik ab und machen deine bestehende Website ohne Umbau sichtbar für ChatGPT, Claude & die KI-Agenten von 2027. Soll ich dir zeigen, wie einfach der Start für deinen Betrieb ist, oder testen wir direkt deine Domain kostenlos?"
          : "Hey! Willkommen bei Parsory — bei uns bist du in guten Händen. Egal ob Handwerks-, Elektro-, Solar-, Technikbetrieb oder Entwicklerteam: Wir helfen dir Schritt für Schritt, deine Website ohne Umbau sichtbar für KI-Agenten zu halten. Frag mich einfach alles zu Nutzen, Integration & Preisen — oder füg direkt deine Domain hier ein."
        : askedWellbeing
          ? "Doing great — all systems green in Berlin! Glad you stopped by. You're in good hands: we take the AI-protocol complexity off your plate so your existing website stays visible to ChatGPT, Claude, and AI agents heading into 2027 — zero rebuild required. Want to see how easy setup is for your business or check your domain free?"
          : "Hey! Welcome to Parsory — you're in good hands. Whether you run a local trade/service business or a software team, we'll walk you through making your existing site visible to AI agents with zero rebuild. Ask anything about how it works, integration, or pricing — or paste your domain right here.",
      locale,
      source: "local",
      kind: "conversation",
      topic: null,
      suggestedTopics: defaultTopicsForPath(pathname),
      actions: [
        {
          label: isDe ? "Kostenlosen Scan starten (0 €)" : "Run a Free Scan (0 €)",
          href: "/",
          emphasis: "primary",
        },
      ],
      suggestedCategory: "other",
      offerEscalation: false,
    };
  }

  // 6. Thanks / appreciation / goodbye
  if (
    /\b(thanks|thank you|thx|ty|danke|vielen dank|super|klasse|perfekt|awesome|great|cool|nice|helpful|bye|tschues|tschuess|ciao|bis bald)\b/.test(
      norm,
    )
  ) {
    return {
      text: isDe
        ? "Sehr gerne! Wenn du später noch Fragen zu deinem Score, dem 10-Dateien-Kit oder Hosted MCP hast, bin ich jederzeit hier."
        : "Anytime! If you have questions later about your score, the 10-file Headless Kit, or connecting Hosted MCP, I'm right here.",
      locale,
      source: "local",
      kind: "conversation",
      topic: null,
      suggestedTopics: defaultTopicsForPath(pathname).slice(0, 2),
      actions: [],
      suggestedCategory: "other",
      offerEscalation: false,
    };
  }

  // 7. Identity / "who are you?" / "are you an AI?"
  if (
    /\b(who are you|what are you|are you ai|are you a bot|wer bist du|bist du eine ki|bist du ein bot)\b/.test(
      norm,
    )
  ) {
    return {
      text: isDe
        ? "Ich bin der Parsory-Assistent — gebaut für schnelle, faktenbasierte Antworten rund um Parsory (Headless Surface Compiler, Hosted MCP, 10-Dateien-Kit, Preise & Support), ohne Fantasie-Rabatte oder Halluzinationen. Wobei kann ich dir helfen?"
        : "I'm the Parsory Assistant — built to give you fast, factual answers on Parsory's Headless Surface Compiler, Hosted MCP servers, 10-file kits, pricing, and troubleshooting without guesswork. What are you building?",
      locale,
      source: "local",
      kind: "conversation",
      topic: null,
      suggestedTopics: pickTopics([
        "sales-what-is-parsory",
        "product-stack-compatibility",
        "billing-plans-compare",
      ]),
      actions: [],
      suggestedCategory: "other",
      offerEscalation: false,
    };
  }

  // 8. Low-confidence match: offer the closest topic politely instead of a dead-end
  if (match.bestMatch) {
    return {
      text: isDe
        ? `Meintest du vielleicht **${match.bestMatch.title}**? Hier sind die wichtigsten Punkte — oder schreib kurz ein Stichwort dazu:`
        : `This looks closest to **${match.bestMatch.title}** — here are the key details, or feel free to clarify in a few words:`,
      locale,
      source: "local",
      kind: "playbook",
      topic: match.bestMatch,
      suggestedTopics: match.alternatives.slice(0, 3),
      actions: [...match.bestMatch.actions],
      suggestedCategory: match.suggestedCategory,
      offerEscalation: false,
    };
  }

  // 9. Graceful, friendly clarification (NEVER a robotic dead-end form dump!)
  return {
    text: isDe
      ? "Gute Frage — erzähl mir kurz ein paar Worte mehr (z. B. deinen Tech-Stack, deine Domain oder ob es um Preise, Hosted MCP, ein Scan-Ergebnis oder eine Rechnung geht), oder wähl direkt ein Thema unten:"
      : "Good question — give me a touch more context (like your stack, your domain, or whether you're asking about pricing, Hosted MCP, a scan score, or billing), or pick a topic below:",
    locale,
    source: "local",
    kind: "clarify",
    topic: null,
    suggestedTopics: defaultTopicsForPath(pathname),
    actions: [],
    suggestedCategory: "other",
    offerEscalation: false,
  };
}

/* -------------------------------------------------------------------------- */
/*  Optional Zero-Cost Local Ollama / EU LLM Grounded Layer                   */
/* -------------------------------------------------------------------------- */

export interface GroundedLlmConfig {
  baseUrl: string;
  model: string;
  apiKey?: string;
}

const PARSORY_GROUNDED_SYSTEM_PROMPT = `You are "Ask Parsory", the warm, reassuring, sharp product, onboarding & technical concierge for Parsory.com ("The Headless Surface Compiler & Hosted MCP Layer", built in Berlin, Germany by Arne Setkewitz — An Orchspire Product).

CORE RULES (STRICT — NEVER VIOLATE):
1. Reply in the EXACT language the visitor uses (German or English). Be calm, reassuring ("you're in good hands — no tech stress"), clear, and concise (2–5 short sentences max, or 3 crisp bullets).
2. Match the visitor's technical depth: for small businesses, trades, electricians, solar installers, technicians, and non-technical owners, explain in plain business language how Parsory keeps their existing site visible as more customer discovery shifts to ChatGPT, Claude, Copilot & AI agents into 2027 — and guide integration effortlessly (Pro Hosted Surface runs automatically; or email the 10-file ZIP + AI_IDE_FIX_PROMPT.md to any webmaster in 2 minutes). For developers, stay technically sharp and exact.
3. NEVER invent features, discounts, promo codes, SLA guarantees, or false promises of guaranteed rankings, traffic, or revenue in third-party AI systems (German § 5 UWG & Terms § 6 strictly forbid guaranteed revenue/ranking claims). Never claim manual done-for-you website logins on self-serve plans.
4. NEVER use legacy labels ("Agent-Ready Scanner" or "Fix-Pack") and NEVER cite repealed German laws (TMG, RStV, TTDSG, EU ODR).

VERIFIED PARSORY FACTS:
- Mission ("The Second Door"): Leaves existing human storefronts untouched on ANY host (Next.js/Vercel, Shopify, WordPress, WooCommerce, Webflow, AWS, Hetzner, self-hosted) and adds the invisible Headless & MCP Agent Layer beside it. Zero CDN lock-in.
- Free Tier (0 €): Unlimited public Dual-Fetch scans (Raw HTTP vs. sandboxed Chromium), 3-pillar deterministic 0–100 score (Perception 36 / Structure 46 / Operability 18 base pts across 10 checks), SSR hydration gap, AI crawler matrix, Generative-UI blind-spot preview, 1 complete top-blocker fix, 5-line llms.txt teaser. Zero signup required.
- Headless Kit Pass (8.99 € one-time, 0% VAT pursuant to § 19 UStG): 3 permanent report unlocks (2.99 €/domain), never expire, no subscription. Unlocks full report + SHA-256 verified 10-file host-agnostic Headless Transformation Kit ZIP (llms.txt, llms-full.txt, well-known-mcp-server-card.json, well-known-api-catalog.json, mcp-server-starter.ts, markdown-middleware.ts, schema-org.jsonld, robots-ai-patch.txt, AI_IDE_FIX_PROMPT.md, MANIFEST.sha256).
- Pro Continuous (18.95 € / month, 0% VAT pursuant to § 19 UStG): Up to 5 continuously monitored domains on any host, Instant Live Hosted Domain MCP Server (/api/surface/<domain>/mcp with get_overview, get_pricing, list_sections, search_content), auto-synced hosted llms.txt & Server Card, weekly drift checks, unlimited unlocks on monitored projects, CI/CD API keys (POST /api/v1/scan), Pro Remote MCP (POST /api/mcp). Cancellable monthly via Stripe Billing Portal or without login at /kuendigen (§ 312k BGB).
- Agency / > 5 domains: Custom B2B plans on request (never quote an unapproved agency price).
- Privacy & Security: Berlin/EU operated, zero third-party ad trackers, locally self-hosted fonts, strictly necessary first-party cookies only (§ 25 Abs. 2 Nr. 2 TDDDG), strict SSRF shield (blocks localhost/private/Tailscale IPs), passwordless 6-digit Resend OTP, GoBD PDF invoices via Stripe.
- Support & escalation: Resolve questions directly in chat first; only for unresolved edge cases, urgent incidents, or custom B2B plans point users to open a tracked ticket at /support?escalate=1#ticket-escalation (statutory contact details live on /impressum).`;

/**
 * Calls an optional OpenAI-compatible endpoint (e.g. local Mac mini M4 Ollama at
 * `http://host.docker.internal:11434/v1` for 0 €, or Mistral EU / OpenAI / Gemini).
 * Always times out safely in 6.5s and returns `null` on any error so Layer 1
 * responds instantaneously without breaking the chat.
 */
export async function generateGroundedLlmText(params: {
  config: GroundedLlmConfig;
  message: string;
  history: readonly ConciergeHistoryTurn[];
  retrievedTopics: readonly SupportTopic[];
  pathname: string;
}): Promise<string | null> {
  const baseUrl = params.config.baseUrl.replace(/\/+$/, "");
  if (!baseUrl || !params.config.model) return null;

  const contextBlock =
    params.retrievedTopics.length > 0
      ? `\n\nRELEVANT VERIFIED PLAYBOOKS FOR THIS MESSAGE:\n${params.retrievedTopics
          .slice(0, 3)
          .map(
            (t) =>
              `- ${t.title}: ${t.summary} Steps: ${t.steps.join(" | ")}`,
          )
          .join("\n")}`
      : "";

  const safeHistory = params.history
    .slice(-6)
    .map((h) => ({
      role: h.role,
      content: h.text.slice(0, 500),
    }));

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (params.config.apiKey) {
    headers.Authorization = `Bearer ${params.config.apiKey}`;
  }

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(6500),
      body: JSON.stringify({
        model: params.config.model,
        temperature: 0.35,
        max_tokens: 260,
        messages: [
          {
            role: "system",
            content: `${PARSORY_GROUNDED_SYSTEM_PROMPT}\nCurrent page: ${params.pathname}${contextBlock}`,
          },
          ...safeHistory,
          { role: "user", content: params.message.slice(0, 500) },
        ],
      }),
    });

    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as {
      choices?: Array<{ message?: { content?: string } }>;
    } | null;
    const content = data?.choices?.[0]?.message?.content?.trim();
    if (!content || content.length < 4) return null;
    return content;
  } catch {
    return null;
  }
}
