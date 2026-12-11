import type { SupportTicketCategory } from "@/db/schema";
import { PRO_MAX_MONITORED_DOMAINS } from "@/lib/billing/plans";
import { isValidDomainSlug } from "@/lib/utils/url";
import { socialReply, withoutGreeting } from "./small-talk";
import { conversationIntent, exampleFor, isAboutConcierge, mentionedIndustry, type ConversationPrompt } from "./sales-conversation";
import {
  getSupportTopicById,
  localizeSupportTopic,
  matchSupportQuery,
  normalizeSupportText,
  type SupportActionLink,
  type SupportTopic,
} from "./knowledge";

type ReplyLocale = "en" | "de";

export interface ConciergeHistoryTurn {
  role: "user" | "assistant";
  text: string;
  topicId?: string;
  guideStep?: number;
  locale?: ReplyLocale;
  nextPrompt?: ConversationPrompt;
  candidateTopicId?: string;
}

export interface ConciergeReply {
  text: string;
  locale: ReplyLocale;
  source: "local";
  kind: "conversation" | "domain" | "playbook" | "clarify" | "human";
  topic: SupportTopic | null;
  nextPrompt?: ConversationPrompt;
  /** Zero-based index into the localized guide. Only set for a single-step answer. */
  guideStep?: number;
  suggestedTopics: SupportTopic[];
  actions: SupportActionLink[];
  suggestedCategory: SupportTicketCategory;
  offerEscalation: boolean;
}

export function detectReplyLocale(raw: string, fallback: ReplyLocale = "en"): ReplyLocale {
  const norm = normalizeSupportText(raw);
  if (/^(can|could|does|do|is|what|which|where|why|how|i|we)\b/.test(norm)) return "en";
  if (/\b(alles|mir|dir|morgen|abend|mahlzeit|gruezi|halloechen|tschuess|schoenen|schoenes|freut|verstanden|vielen|dank|schoen|klasse|witz|jemand|bis bald|bis dann|gute nacht|guten tag|was geht|klingt gut|laeuft|erzaehl|perfekt|wetter)\b/.test(norm)) return "de";
  if (/^(was (?:macht|kann|kostet|zeigt|bringt|bedeutet|uebernimmt)|welchen|braucht|koennt|kennt|habt|uebernehmt|unterstuetzt)\b/.test(norm)) return "de";
  if (/[äöüß]/i.test(raw) || /\b(hallo|moin|servus|guten|wie|warum|wo|wer|welche\w*|kann|koennen|muss|ich|wir|du|euer|mein\w*|dein\w*|danke|bitte|hilfe|geht\w*|preis\w*|kostet|kosten|rechnung\w*|kuendigen|widerruf|dsgvo|funktioniert|brauche|habt|gibt|nicht|oder|und|fuer|mit|der|das|ist|bei|sicher|weiter|mehr|kunden|umsatz|gewinn|einrichten|schritt\w*)\b/.test(norm)) return "de";
  if (/\b(i|how|what|can|could|is|does|do|will|are|the|my|hello|hi|thanks|and|yes|next|pricing|price|cost|steps|help|please|with)\b/.test(norm)) return "en";
  return fallback;
}

function topicsById(ids: readonly string[], locale: ReplyLocale): SupportTopic[] {
  return [...new Set(ids)].flatMap((id) => {
    const topic = getSupportTopicById(id);
    return topic ? [localizeSupportTopic(topic, locale)] : [];
  });
}

// Only an explicit URL/domain invitation may reflect a hostname in an answer.
// The scan form still validates and submits the actual target separately.
function pastedDomain(raw: string): string | null {
  const candidate = raw.replace(/^(?:(?:please|bitte)\s+)?(?:scan|check|pruefe|prüfe|scanne)\s+/i, "").trim();
  if (/\s|@|\\/.test(candidate)) return null;
  if (!/^(?:https?:\/\/)?[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+(?::\d+)?(?:[/?#].*)?$/iu.test(candidate)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`);
    if (url.port || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    // Product filenames/framework names like "llms.txt" and "Next.js" are also chat subjects.
    if (!isValidDomainSlug(host) || /\.(?:\d+|txt|js|ts|json|jsonld|xml|md|zip|css|html|internal|localhost)$/.test(host)) return null;
    return host;
  } catch {
    return null;
  }
}

const PLATFORM_GUIDES: ReadonlyArray<[RegExp, string]> = [
  [/\b(shopify|webflow)\b/, "integration-managed-storefront"],
  [/\b(wordpress|woocommerce)\b/, "integration-wordpress"],
  [/\b(next\.?js|vercel)\b/, "integration-nextjs"],
];

// A platform name can be the whole answer to a setup question. Allow ordinary
// setup vocabulary but leave questions about payments, errors etc. to the index.
const PLATFORM_SETUP_WORDS = new Set((
  "i we my our a an the this it is are have do can how use using run runs built existing " +
  "shop site store website on with in for to into set up setup install integrate connect parsory " +
  "ich wir mein meine unser unsere habe haben nutze nutzen verwende verwenden betreibe betreiben " +
  "laeuft mit auf bei ist eine einen ein und wie kann verbinde richte einrichten integriere installieren"
).split(" "));

function platformFromSetup(norm: string): SupportTopic | null {
  for (const [pattern, id] of PLATFORM_GUIDES) {
    if (!pattern.test(norm)) continue;
    const rest = norm.replace(pattern, "").split(/\s+/).filter(Boolean);
    if (rest.every((word) => PLATFORM_SETUP_WORDS.has(word))) return getSupportTopicById(id);
  }
  return null;
}

const NEXT_STEP = /^(?:(?:and|und) )?(?:next|continue|weiter|what(?: s| is)? next|next steps?|then what|tell me more|show me(?: the steps)?|walk me through it|step by step|what do i do next|wie genau|wie weiter|was (?:kommt )?(?:dann|danach)|naechste(?:r|n)? schritt(?:e)?|wie geht(?: es| s)? weiter|zeig mir die schritte|schritt fuer schritt|mehr details)$/;
const SETUP_QUESTION = /^(?:(?:and|und) )?(?:how (?:do i|can i|to) (?:set (?:it|this|that) up|install (?:it|this)|integrate (?:it|this)|connect my (?:site|website))|wie (?:richte ich (?:es|das) ein|installiere ich (?:das|es)|integriere ich (?:das|es)|geht die integration)|setup|installation|einrichten)$/;

/** Unwrap a polite request, retaining the complete subject for catalog matching. */
function questionSubject(words: string): string {
  const german = /^(?:kannst du (?:mir |uns )?(?:bitte )?bei (.+) helfen|kennst du dich mit (.+) aus|was kannst du mir (?:ueber|zu) (.+) sagen)$/.exec(words);
  if (german) return german[1] ?? german[2] ?? german[3] ?? words;
  return words.replace(/^(?:(?:can|could) you (?:please )?(?:help (?:me |us )?with|tell me about|tell me)|kannst du mir (?:bitte )?sagen)\s+/, "");
}

/** Source text always comes from a catalog record, including optional individual steps. */
export function buildGuideReply(id: string, locale: ReplyLocale, step?: number): ConciergeReply {
  const original = getSupportTopicById(id);
  if (!original) throw new Error("Unknown support guide");
  const topic = localizeSupportTopic(original, locale);
  const stepText = step !== undefined ? topic.steps[step] : undefined;
  return {
    kind: "playbook", source: "local", locale, topic,
    text: stepText ?? topic.summary,
    guideStep: stepText === undefined ? undefined : step,
    actions: [...topic.actions],
    suggestedTopics: topicsById(topic.relatedIds.slice(0, 3), locale),
    suggestedCategory: topic.category, offerEscalation: topic.category === "agency",
  };
}

/**
 * Both chat surfaces and the API use the same local catalog. Prior assistant
 * prose never becomes evidence, even when supplied by an older API client.
 */
export function buildLocalConciergeReply(
  rawQuery: string, pathname = "/", history: readonly ConciergeHistoryTurn[] = [], preferredLocale: ReplyLocale = "en",
): ConciergeReply {
  const recent = history.slice(-8);
  const lastAssistant = recent.findLast((turn) => turn.role === "assistant");
  const lastQuestion = recent.findLast((turn) => turn.role === "user")?.text.slice(0, 500) ?? "";
  // Skip complete social opening clauses when there is a separate question.
  // A URL containing punctuation is still one uninterrupted input.
  const clauses = rawQuery.trim().slice(0, 500).split(/(?<=[!?;])\s+/);
  while (clauses.length > 1) {
    const opening = clauses[0];
    if (!opening) break;
    const words = normalizeSupportText(opening);
    if (!socialReply(opening, words, preferredLocale, false) && !isAboutConcierge(conversationIntent(withoutGreeting(words))?.intent)) break;
    clauses.shift();
  }
  const trimmed = clauses.join(" ");
  const normalized = normalizeSupportText(trimmed).replace(/[.]+$/, "");
  const norm = questionSubject(withoutGreeting(normalized) || normalized);
  const recognized = conversationIntent(norm);
  const intent = recognized?.intent;
  const startingLocale = detectReplyLocale(rawQuery, lastAssistant?.locale ?? detectReplyLocale(lastQuestion, preferredLocale));
  const locale = recognized?.locale ?? (trimmed === rawQuery ? startingLocale : detectReplyLocale(trimmed, startingLocale));
  const de = locale === "de";
  const base: ConciergeReply = {
    text: "", locale, source: "local", kind: "conversation", topic: null,
    suggestedTopics: [], actions: [], suggestedCategory: "other", offerEscalation: false,
  };
  const supportContact = (): ConciergeReply => ({
    ...base, kind: "human", offerEscalation: true,
    text: de ? "Du kannst dein Anliegen direkt an das Parsory-Team schicken. Im Support-Center bekommst du eine Ticketnummer für deine Rückfrage."
      : "You can send your question directly to the Parsory team. The support form gives you a ticket number for follow-up.",
    actions: [{ label: de ? "Support-Ticket eröffnen" : "Open a support ticket", href: "/support?escalate=1#ticket-escalation", emphasis: "primary" }],
  });

  if (/\b(talk to (?:a |an )?(?:human|person|someone)|speak (?:with|to) (?:a |an )?(?:human|person|someone)|real person|contact support|support team|email you|open (?:a )?ticket|mit (?:einem |einer )?(?:menschen|mitarbeiter\w*)|ansprechpartner|support kontaktieren|e mail schreiben|ticket (?:eroeffnen|schreiben))\b/.test(norm) || /^(human|mensch|kontakt|ticket)$/.test(norm)) {
    return supportContact();
  }

  const domain = pastedDomain(trimmed);
  if (domain) {
    return {
      ...base, kind: "domain", suggestedCategory: "scanner",
      text: de ? `Öffne den kostenlosen Scan für **${domain}**. Die Domain ist bereits eingetragen. Nach dem Scan zeigt der Bericht, welche Inhalte direkt lesbar sind, was erst im Browser erscheint und welchen Punkt du zuerst verbessern kannst.`
        : `Open the free scan with **${domain}** already filled in. Once you run it, the report shows what is readable in the first response, what appears only in the browser, and which issue to tackle first.`,
      actions: [{ label: de ? "Kostenlosen Scan vorbereiten" : "Prepare free scan", href: `/?domain=${encodeURIComponent(domain)}#hero-scan-url-input`, emphasis: "primary" }],
      suggestedTopics: topicsById(["scanner-ssr-gap-score", "sales-business-outcomes"], locale),
    };
  }

  const prompt = lastAssistant?.nextPrompt;
  const accepts = /^(?:ja|jap|jo|klar|gerne?|ja (?:gerne?|bitte|klar)|ok(?:ay)?|mach mal|yes(?: please)?|yep|sure|go ahead|please do|sounds good)$/.test(norm);
  const continues = accepts || NEXT_STEP.test(norm) || /^(?:und wie|wie denn|und jetzt|and how|how so)$/.test(norm);
  if (prompt === "confirm-guide" && continues) {
    const confirmed = getSupportTopicById(lastAssistant?.candidateTopicId);
    if (confirmed) return buildGuideReply(confirmed.id, locale);
  }
  const scanInvitation = (): ConciergeReply => ({
    ...base,
    text: de ? "Nimm eine Seite, über die du Kunden gewinnen möchtest. Schick mir ihre öffentliche Adresse, dann bereite ich den kostenlosen Scan für dich vor."
      : "Pick a page you’d like customers to find. Send me its public address and I’ll set up the free scan for you.",
    actions: [{ href: "/", label: de ? "Zum kostenlosen Scan" : "Open the free scan", emphasis: "primary" }],
  });
  const industry = mentionedIndustry(norm) ?? recent.filter((turn) => turn.role === "user")
    .map((turn) => mentionedIndustry(normalizeSupportText(turn.text))).findLast((value) => value !== undefined);
  const example = (): ConciergeReply => ({
    ...base, text: exampleFor(industry, locale), nextPrompt: "scan",
    actions: [{ href: "/", label: de ? "Eigene Seite prüfen" : "Check my page" }],
  });
  const capabilities = (): ConciergeReply => ({
    ...base, nextPrompt: "capabilities",
    text: de ? "Ich kann dir Parsory erklären, einen kostenlosen Scan für deine Seite vorbereiten oder dich Schritt für Schritt durch die Einrichtung führen. Womit möchtest du anfangen?"
      : "I can explain how Parsory works, help you start a free scan of your site, or walk you through setup. Where would you like to start?",
    actions: [
      { href: "/support?topic=sales-what-is-parsory", label: de ? "Parsory verstehen" : "Explain Parsory" },
      { href: "/", label: de ? "Website prüfen" : "Check my site" },
      { href: "/support?topic=product-stack-compatibility", label: de ? "Einrichtung" : "Setup" },
    ],
  });
  if (intent === "specialty") {
    return {
      ...base, nextPrompt: "example",
      text: de ? "Teste mich gern! Bei Parsory kenne ich mich aus. Soll ich dir zeigen, warum du in einem Shop einen Preis siehst, den ein KI-Assistent übersehen kann?"
        : "Try me! Parsory is my specialty. Want to see why a shopper can see a price that an AI assistant might miss?",
    };
  }
  if (intent === "capabilities") return capabilities();
  if (intent === "identity") {
    return { ...base, text: de ? "Ich bin der digitale Concierge von Parsory. Ich helfe dir, deinen Scan zu verstehen und deine Website für KI-Assistenten lesbar zu machen."
      : "I’m Parsory’s digital concierge. I can help you understand your scan and make your site readable to AI assistants." };
  }
  if (intent === "sources") {
    return { ...base, text: de ? "Meine Produktantworten kommen aus den Parsory-Leitfäden. Ich kann eine Frage missverstehen. Bei einer Anleitung kannst du die Schritte im Hilfe-Center nachlesen."
      : "My product answers come from Parsory’s guides. I can misunderstand a question. You can check the steps for a guide in the Help Center." };
  }
  if (prompt === "capabilities") {
    const choice = norm.replace(/\b(?:bitte|please|gerne|option|nummer|number|the|das|die|den)\b/g, " ").replace(/\s+/g, " ").trim();
    if (/^(?:1|eins|one|erste[sr]?|first(?: one)?|produkt|produkt verstehen|parsory verstehen|explain parsory)$/.test(choice)) return buildGuideReply("sales-what-is-parsory", locale);
    if (/^(?:2|zwei|two|zweite[sr]?|second(?: one)?|scan|website pruefen|check my site)$/.test(choice)) return scanInvitation();
    if (/^(?:3|drei|three|dritte[sr]?|third(?: one)?|einrichtung|setup|integration)$/.test(choice)) return buildGuideReply("product-stack-compatibility", locale);
    if (accepts) return example();
  }
  if (prompt && /^(?:nein|nee|lieber nicht|nein danke|no|no thanks|not now)$/.test(norm)) {
    return { ...base, text: de ? "Alles klar. Wenn später etwas auftaucht, bin ich hier." : "Of course. I’m here if anything comes up." };
  }
  if (intent === "fit" && prompt === "example") return example();
  if (intent === "fit") {
    return {
      ...base, nextPrompt: "example",
      text: de ? "Wenn Kunden deine Angebote über KI-Assistenten finden sollen, lohnt sich ein Blick. Parsory zeigt dir etwa, ob ein Assistent deinen Preis genauso lesen kann wie ein Besucher. Soll ich dir ein Beispiel zeigen?"
        : "If you want customers to find your offers through AI assistants, it’s worth checking. Parsory shows, for instance, whether an assistant can read the price a shopper sees. Want an example?",
    };
  }
  if (intent === "benefit") {
    if (industry) return example();
    if (lastAssistant?.topicId === "integration-wordpress") {
      return {
        ...base, nextPrompt: "scan",
        text: de ? "Bei WordPress siehst du, was dein Theme und deine Plugins schon über dein Angebot ausgeben. Fehlt etwa ein sichtbarer Preis im auslesbaren Text, hat dein Webpartner einen konkreten Befund zum Prüfen. Wollen wir eine Seite nehmen?"
          : "On WordPress, you can see what your theme and plugins already publish about an offer. If a visible price is missing from the readable text, your site manager has a specific finding to check. Shall we start with a page?",
      };
    }
    return {
      ...base, nextPrompt: "scan",
      text: de ? "Du siehst, welche wichtigen Angaben ein Assistent auf deiner Seite übersieht – etwa einen Preis oder den Link zur Buchung. Im kostenlosen Bericht bekommst du für die wichtigste gefundene Hürde einen Lösungsvorschlag. Sollen wir mit einer deiner Seiten anfangen?"
        : "You can spot details an assistant misses, like a price or a booking link. The free report gives you a fix for the most important issue it finds. Want to start with one of your pages?",
    };
  }
  if (intent === "example" || (prompt === "example" && (continues || intent === "unsure"))) return example();
  if (intent === "scan" || (continues && prompt === "scan")) return scanInvitation();
  if (intent === "unsure") {
    const topic = getSupportTopicById(lastAssistant?.topicId);
    if (topic) return buildGuideReply(topic.id, locale, lastAssistant?.guideStep ?? 0);
    if (prompt === "scan") return scanInvitation();
    return {
      ...base, nextPrompt: "example",
      text: de ? "Fangen wir bei deinen Kunden an. Stell dir vor, jemand fragt einen Assistenten nach deinem Angebot. Findet er den Preis und einen Weg, dich zu erreichen? Ich kann dir das an einem Beispiel zeigen."
        : "Let’s start with your customers. If someone asks an assistant about your offer, can it find the price and a way to reach you? I can walk you through an example.",
    };
  }
  if (continues && prompt === "choose") return example();
  if (accepts && prompt === "support") return supportContact();
  if (accepts && lastAssistant?.topicId && lastAssistant.guideStep === undefined) {
    const topic = getSupportTopicById(lastAssistant.topicId);
    if (topic) return buildGuideReply(topic.id, locale, 0);
  }
  const social = socialReply(trimmed, normalized, locale, Boolean(lastAssistant));
  if (social) return { ...base, text: social };

  if (/^(?:system status|status|is parsory (?:up|down|online)|are (?:all |your )?systems (?:green|up|operational)|laeuft parsory|ist parsory (?:erreichbar|online)|sind alle systeme (?:gruen|online))(?: in berlin)?$/.test(norm)) {
    return {
      ...base, text: de ? "Den aktuellen Zustand von Parsory siehst du auf der Live-Statusseite." : "You can see how Parsory is running on the live status page.",
      actions: [{ label: de ? "Live-Status ansehen" : "Check live status", href: "/status" }],
    };
  }
  const guideTurn = recent.findLast((turn) => turn.role === "assistant" && Boolean(turn.topicId));
  const previous = getSupportTopicById(guideTurn?.topicId);
  if (previous && NEXT_STEP.test(norm)) {
    // Translations can have a different number of steps. A language switch
    // starts that version at its first step.
    const current = locale === guideTurn?.locale ? guideTurn?.guideStep : undefined;
    const next = Number.isInteger(current) && current !== undefined && current >= 0 ? current + 1 : 0;
    const guide = localizeSupportTopic(previous, locale);
    if (next < guide.steps.length) return buildGuideReply(previous.id, locale, next);
    return {
      ...base, actions: [...guide.actions], suggestedTopics: topicsById(guide.relatedIds.slice(0, 3), locale),
      text: de ? "Das war der letzte Schritt dieser Anleitung. Welchen Punkt möchtest du genauer ansehen?"
        : "That was the last step in this guide. Which part would you like to look at more closely?",
    };
  }
  const platform = platformFromSetup(norm);
  if (platform) return buildGuideReply(platform.id, locale);
  if (SETUP_QUESTION.test(norm)) {
    return previous?.id.startsWith("integration-")
      ? buildGuideReply(previous.id, locale, 0)
      : buildGuideReply("product-stack-compatibility", locale);
  }
  // The pricing welcome asks how many sites the visitor manages.
  const count = /^(?:(?:i|we|ich|wir) (?:manage|have|run|betreue|betreuen|habe|haben) )?(\d{1,4})(?: (?:client )?(sites?|websites?|domains?|shops?))?$/.exec(norm);
  if (count && Number(count[1]) > 0 && (count[2] || pathname === "/pricing" || previous?.id === "billing-plans-compare")) {
    return buildGuideReply(Number(count[1]) > PRO_MAX_MONITORED_DOMAINS ? "agency-custom-b2b" : "billing-plans-compare", locale);
  }

  if (/\b2027\b/.test(norm) && /traffic|internetverkehr|datenverkehr/.test(norm)) {
    const guide = buildGuideReply("sales-business-outcomes", locale);
    return {
      ...guide,
      text: de
        ? "Für den Anteil des Internetverkehrs durch Agenten im Jahr 2027 haben wir keine belastbare Zahl. Was du heute prüfen kannst: Finden sich dein Angebot, dein Preis und dein Kontaktweg im Scan? Nach einer Änderung kannst du denselben Befund vergleichen."
        : "We don’t have a verified figure for the share of internet traffic agents will generate in 2027. You can check something concrete today. Scan one offer, look for its price and contact details, and compare the same finding after a change.",
    };
  }

  const match = matchSupportQuery(norm);
  if (match.bestMatch && match.confidence !== "low") return buildGuideReply(match.bestMatch.id, locale);

  const nearby = match.bestMatch ? [match.bestMatch, ...match.alternatives].slice(0, 3) : [];
  if (/\b(include[sd]?|compatible|certifi\w+|soc 2|support[s]?|rabatt|unterstuetzt|zertifi\w+|kompatibel)\b/.test(norm)) {
    return {
      ...base, kind: "clarify", nextPrompt: "support", offerEscalation: true,
      text: de ? "Für diese Frage habe ich keine verlässliche Antwort. Soll ich dir den direkten Kontakt zum Parsory-Team zeigen?"
        : "I don’t have a reliable answer for that question. Would you like the direct contact for the Parsory team?",
      suggestedTopics: nearby.slice(0, 2).map((topic) => localizeSupportTopic(topic, locale)),
    };
  }
  if (prompt === "choose" || prompt === "support") return { ...capabilities(), kind: "clarify" };
  return {
    ...base, kind: "clarify", nextPrompt: "choose",
    text: de
      ? "Ich bin mir nicht sicher, welchen Punkt du meinst. Soll ich dir an einer Beispielseite zeigen, was Parsory sichtbar macht?"
      : "I’m not sure which part you mean. Would it help to see what Parsory can uncover on an example page?",
    suggestedTopics: nearby.length ? nearby.slice(0, 2).map((topic) => localizeSupportTopic(topic, locale))
      : topicsById(["sales-business-outcomes", pathname === "/pricing" ? "billing-plans-compare" : "product-stack-compatibility"], locale),
  };
}

/** Free-text entry point. Exact commands and known questions avoid fetching
 * the embedding chunk; a missing or slow chunk leaves the local reply usable. */
export async function resolveConciergeReply(
  question: string, pathname = "/", history: readonly ConciergeHistoryTurn[] = [], preferredLocale: ReplyLocale = "en",
): Promise<ConciergeReply> {
  const reply = buildLocalConciergeReply(question, pathname, history, preferredLocale);
  if (reply.kind !== "clarify" || reply.nextPrompt === "support") return reply;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    const semantic = await Promise.race([
      import("./semantic-guides"),
      new Promise<null>((resolve) => { deadline = setTimeout(() => resolve(null), 3000); }),
    ]);
    const match = semantic?.matchGuideMeaning(question.trim().slice(0, 500));
    if (!match) return reply;
    if (match.decision === "answer") return buildGuideReply(match.topic.id, reply.locale);
    const guide = localizeSupportTopic(match.topic, reply.locale);
    return {
      ...reply, nextPrompt: "confirm-guide", actions: [], offerEscalation: false, suggestedTopics: [guide],
      text: reply.locale === "de" ? `Meinst du „${guide.title}“? Dann zeige ich dir die passenden Schritte.`
        : `Do you mean “${guide.title}”? I can walk you through it.`,
    };
  } catch {
    return reply;
  } finally {
    clearTimeout(deadline);
  }
}
