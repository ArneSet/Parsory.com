import { boundedEditDistance, normalizeSupportText } from "./knowledge";

type Locale = "en" | "de";
// Only these local destinations can be resumed by a short reply such as “yes”.
export const CONVERSATION_PROMPTS = ["example", "scan", "choose", "support", "capabilities", "confirm-guide"] as const;
export type ConversationPrompt = (typeof CONVERSATION_PROMPTS)[number];

const expressions = {
  capabilities: {
    de: ["was kannst du", "was kannst du alles", "was kannst du für mich tun", "was machst du", "was machst du hier",
      "kannst du mir helfen", "wie kannst du mir helfen", "wobei hilfst du mir", "wobei kannst du helfen",
      "womit kannst du mir helfen", "was sind deine Fähigkeiten", "wofür bist du da", "was hast du drauf",
      "was kann ich dich fragen", "bei was kannst du mir helfen", "bei welchen Themen kennst du dich aus", "hilfe"],
    en: ["what can you do", "what can you do for me", "can you help", "can you help me", "how can you help me",
      "what can you help with", "what are you good at", "what are your capabilities", "what do you do here",
      "what can I ask you", "what can I ask you about", "what do you know about", "help"],
  },
  specialty: {
    de: ["bist du schlau", "wie schlau bist du", "bist du intelligent", "wie intelligent bist du", "bist du clever",
      "wie clever bist du", "bist du klug", "wie klug bist du", "kennst du dich aus", "verstehst du mich"],
    en: ["are you smart", "how smart are you", "are you clever", "are you intelligent", "how intelligent are you",
      "do you know your stuff", "do you understand me"],
  },
  identity: {
    de: ["wer bist du", "was bist du", "bist du eine KI", "bist du ein Bot", "bist du ein Mensch", "mit wem spreche ich", "wie heißt du"],
    en: ["who are you", "what are you", "are you an AI", "are you a bot", "are you human", "who am I talking to", "what's your name"],
  },
  sources: {
    de: ["woher weißt du das", "woher kommen deine Antworten", "was sind deine Quellen", "kannst du dich irren", "kann ich dir vertrauen"],
    en: ["how do you know that", "where do your answers come from", "what are your sources", "can you be wrong", "can I trust you"],
  },
  fit: {
    de: ["Parsory gut", "ist Parsory gut", "ist das gut", "lohnt sich Parsory", "lohnt sich das für mich", "taugt das was", "wie gut ist Parsory", "warum Parsory", "brauche ich Parsory", "ist das sinnvoll für mich", "ist das was für mich"],
    en: ["Parsory good", "is Parsory any good", "is it good", "is this for me", "is Parsory worth it", "is it worth it for me", "why Parsory", "do I need this"],
  },
  benefit: {
    de: ["was bringt es mir", "was bringt mir das", "was bringt das", "was bringt mir Parsory", "was soll mir das bringen",
      "und was hab ich davon", "was habe ich davon", "was hab ich davon", "wozu ist das gut", "wofür brauch ich das",
      "wie hilft mir das", "warum sollte ich das nutzen", "was springt für mich raus", "was ist mein Vorteil",
      "welchen Nutzen hat das für meinen Betrieb", "was nützt mir das"],
    en: ["what's in it for me", "what do I gain", "how does that help me", "how would this help my business", "what is the benefit", "why should I use it", "what do I get out of it", "what's the point"],
  },
  unsure: {
    de: ["keine Ahnung", "kein Plan", "weiß nicht", "ich weiß es nicht", "ich bin mir nicht sicher", "weiss ich noch nicht", "ich verstehe das nicht", "versteh ich nicht", "ich versteh nur Bahnhof", "wo fange ich an", "ich kenn mich damit nicht aus"],
    en: ["no idea", "idk", "not sure", "I am not sure", "I don’t know", "I have no clue", "I don’t get it", "I’m lost", "where do I start"],
  },
  example: {
    de: ["ein Beispiel", "zum Beispiel", "zeig mir ein Beispiel", "mach es konkret", "wie sieht das konkret aus", "zeig mal", "für meinen Shop", "für mein Restaurant", "für meinen Betrieb", "für meinen Salon"],
    en: ["an example", "for example", "give me an example", "show me", "what would that look like", "for my shop", "for my restaurant", "for my salon"],
  },
  scan: {
    de: ["wie fange ich an", "wie starte ich", "kostenlos testen", "meine Seite testen", "Scan starten"],
    en: ["how do I get started", "try it for free", "test my site", "start a scan"],
  },
} as const;

type Intent = keyof typeof expressions;
export function isAboutConcierge(intent?: Intent): boolean {
  return intent === "capabilities" || intent === "specialty" || intent === "identity" || intent === "sources";
}
type Industry = "restaurant" | "salon" | "shop";
export function mentionedIndustry(words: string): Industry | undefined {
  if (/\b(restaurant|cafe|speisekarte|menu)\b/.test(words)) return "restaurant";
  if (/\b(salon|friseur|friseursalon|hairdresser|barber)\b/.test(words)) return "salon";
  if (/\b(shop|onlineshop|online shop|laden|store|webshop)\b/.test(words)) return "shop";
}

// For value questions the customer and their business are interchangeable slots.
// Keep other nouns (including vendor names) and negations so the generalization
// cannot turn a question about an undocumented integration into a sales pitch.
function valueFrame(input: string, locale: Locale): string {
  const phrase = normalizeSupportText(input);
  const reduced = locale === "de"
    ? phrase.replace(/\b(haette|haett|habe|hab)\b/g, "habe")
      .replace(/\b(nuetzt|bringt|hilft|bringt s)\b/g, "bringt")
      .replace(/\b(mein\w*|klein\w*|einen?|einem|eine[mr]?|als|fuer|die|dem|den|das|es|denn|bitte|auch|ich|mir|mich|uns|parsory|firma|unternehmen|betrieb|geschaeft|laden|onlineshop|shop|restaurant|salon|friseur|friseursalon|eigentlich|genau|jetzt)\b/g, " ")
    : phrase.replace(/\b(useful|helpful|good)\b/g, "good")
      .replace(/\b(a|an|the|my|our|small|little|for|to|me|us|myself|this|that|it|parsory|business|company|shop|store|restaurant|salon|barber|really|actually)\b/g, " ");
  return words(reduced).join(" ");
}
// Ignore conversational padding, while retaining negations and unknown feature names.
const filler = new Set("also mal denn eigentlich bitte jetzt nun ueberhaupt ganz ehrlich wirklich hier hey really please actually just then so".split(" "));
function words(input: string): string[] {
  const phrase = normalizeSupportText(input).replace(/^(?:(?:sag mal|verrat mir|tell me|quick question|kurze frage|und)\s+)+/, "");
  return phrase.replace(/[./_-]+/g, " ").split(/\s+/)
    .filter((word) => word && !filler.has(word) && !/^h+m+$/.test(word)).sort();
}

const samples = (Object.keys(expressions) as Intent[]).flatMap((intent) =>
  (["de", "en"] as const).flatMap((locale) =>
    expressions[intent][locale].map((phrase) => ({ intent, locale, tokens: words(phrase), frame: valueFrame(phrase, locale) })),
  ),
);

/** Match complete meanings, allowing word order, filler and a single misspelling.
 * Extra subject words must be handled by the product index or a clarification. */
export function conversationIntent(input: string): { intent: Intent; locale: Locale } | undefined {
  const tokens = words(input);
  if (!tokens.length || tokens.length > 12) return;
  let near: (typeof samples)[number] | undefined;
  for (const sample of samples) {
    if (tokens.length !== sample.tokens.length) continue;
    const first = tokens.findIndex((token, index) => token !== sample.tokens[index]);
    if (first < 0) return sample;
    const a = tokens[first]!;
    const b = sample.tokens[first]!;
    if (a.length >= 4 && tokens.slice(first + 1).every((token, i) => token === sample.tokens[first + 1 + i])
      && boundedEditDistance(a, b, 1) === 1) near ??= sample;
  }
  if (near) return near;
  for (const locale of ["de", "en"] as const) {
    const frame = valueFrame(input, locale);
    if (frame.split(" ").length < 2) continue;
    const match = samples.find((sample) => sample.locale === locale && sample.frame === frame
      && (sample.intent === "benefit" || sample.intent === "fit"));
    if (match) return match;
  }
}

/** Hypothetical examples. Only a visitor's words select the industry. */
export function exampleFor(industry: Industry | undefined, locale: Locale): string {
  if (industry === "restaurant") {
    return locale === "de"
      ? "Nehmen wir ein Restaurant. Gäste sehen die Speisekarte, sobald die Seite geladen ist. Stehen die Gerichte erst nach dem Laden im Browser da, kann ein Assistent sie beim einfachen Abruf übersehen. Genau diesen Unterschied zeigt dir der Scan."
      : "Take a restaurant menu. Diners see the dishes once the page loads. An assistant reading the initial page might miss them. The scan lets you compare those two views of the menu.";
  }
  if (industry === "salon") {
    return locale === "de"
      ? "Nehmen wir einen Salon. Gäste sehen den Preis für einen Haarschnitt und den Buchungslink. Parsory zeigt dir, welche dieser Angaben bereits beim ersten Abruf lesbar sind und welche erst im Browser erscheinen."
      : "Take a salon. A visitor sees a haircut price and a booking link. Parsory shows which of those details are readable in the first response and which appear only in the browser.";
  }
  return locale === "de"
    ? "Stell dir einen Shop vor. Du siehst am Produkt einen Preis, aber im ursprünglichen Seitentext fehlt er. Ein Assistent kann ihn dann übersehen. Im kostenlosen Scan kannst du beide Ansichten vergleichen und siehst, wo sich eine Änderung lohnt."
    : "Picture a shop where the price appears only after the product page loads. A shopper sees it, but an assistant reading the initial page may miss it. The free scan shows both views so you can see what needs attention.";
}
