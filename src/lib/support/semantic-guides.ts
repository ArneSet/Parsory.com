import model from "./model/potion-en-de.json";
import { localizeSupportTopic, matchSupportQuery, normalizeSupportText, SUPPORT_TOPICS, type SupportTopic } from "./knowledge";

// Each compact row contains a float32 scale, a unigram cost and a signed
// vector. This module is loaded only when the fast resolver is uncertain.
const dims = model.dimensions;
const stride = dims + 5;
const bytes = Uint8Array.from(atob(model.rows), (c) => c.charCodeAt(0));
const data = new DataView(bytes.buffer);
const signed = new Int8Array(bytes.buffer);
const ids = new Map(model.tokens.split(" ").map((token, i) => [token, i]));

function pieces(word: string): number[] {
  const input = "▁" + word;
  const whole = ids.get(input);
  if (whole !== undefined) return [whole];
  if (word.length > 40) return [];
  // Minimum-cost segmentation, using the original tokenizer's unigram costs.
  const cost = new Float32Array(input.length + 1).fill(Infinity);
  const start = new Int16Array(input.length + 1);
  const piece = new Int32Array(input.length + 1);
  cost[0] = 0;
  for (let i = 0; i < input.length; i++) {
    if (!Number.isFinite(cost[i])) continue;
    for (let j = i + 1; j <= input.length; j++) {
      const id = ids.get(input.slice(i, j));
      if (id === undefined) continue;
      const candidate = cost[i]! + bytes[id * stride + 4]!;
      if (candidate < cost[j]!) {
        cost[j] = candidate;
        start[j] = i;
        piece[j] = id;
      }
    }
  }
  if (!Number.isFinite(cost[input.length])) return [];
  const result = [];
  for (let j = input.length; j > 0; j = start[j]!) result.push(piece[j]!);
  return result;
}

function encode(text: string): Float32Array {
  const vector = new Float32Array(dims);
  // The invented brand otherwise splits into unrelated word pieces.
  const words = text.normalize("NFKC").toLowerCase().replace(/\bparsory\b/g, "product").match(/[\p{L}\p{N}]+/gu) ?? [];
  for (const word of words) {
    const parts = pieces(word);
    for (const id of parts) {
      const offset = id * stride;
      const scale = data.getFloat32(offset, true) / parts.length;
      for (let i = 0; i < dims; i++) vector[i] = vector[i]! + scale * signed[offset + 5 + i]!;
    }
  }
  const norm = Math.hypot(...vector) || 1;
  for (let i = 0; i < dims; i++) vector[i] = vector[i]! / norm;
  return vector;
}

// Short descriptions in customers' vocabulary give the index examples of
// the problem, in addition to the product terminology in the guide itself.
const situations: Record<string, string[]> = {
  "sales-what-is-parsory": ["What sort of service does this company provide?", "What's the purpose of this product?", "Wozu dient eure Software?", "Ich möchte verstehen, was dieses Produkt macht."],
  "sales-second-door-no-rebuild": ["Our existing store needs to stay on the same host.", "Can we keep our website as it is?", "Wir würden unsere jetzige Website und unseren Hoster gerne behalten."],
  "sales-business-outcomes": ["How can a business measure the difference after making changes?", "Woran merke ich, ob sich die Arbeit für meinen Betrieb auszahlt?"],
  "billing-plans-compare": ["What will it cost to use the service?", "Welche Kosten kommen auf mich zu?"],
  "billing-invoices-vat": ["I need proof of payment for my accountant.", "Meine Buchhaltung braucht einen Kaufbeleg."],
  "cancel-subscription": ["I don't want my membership to renew.", "Ich möchte die nächste Abbuchung meines Abos beenden."],
  "auth-otp-missing": ["I can't sign in because the email with my code never arrived.", "Ich warte vergeblich auf die Anmeldemail."],
  "scanner-rescan-cache": ["How do I get an updated report after editing the page?", "Die Seite ist geändert. Wie sehe ich den neuen Stand im Bericht?"],
  "scanner-ssr-gap-score": ["Why do bots miss content that visitors can see in a browser?", "Warum sieht ein Bot weniger als ein Besucher?"],
  "sales-managed-hosting": ["Which parts of setup and hosting will you handle for me?", "Was übernimmt Parsory, wenn wir die Einrichtung abgeben wollen?"],
};

// Every label comes from a real guide. A change to guide questions or search
// phrases is picked up on the next build without regenerating model weights.
const guides = SUPPORT_TOPICS.map((topic) => {
  const german = localizeSupportTopic(topic, "de");
  const examples = new Set([
    topic.shortQuestion, german.shortQuestion, topic.title, german.title,
    ...topic.phrases, ...(situations[topic.id] ?? []), ...topic.keywords.filter((keyword) => keyword.includes(" ")),
    ...topic.summary.split(/(?<=[.!?])\s+/), ...german.summary.split(/(?<=[.!?])\s+/),
  ]);
  const vocabulary = new Set(normalizeSupportText([...examples, ...topic.keywords, ...topic.steps, ...german.steps].join(" ")).split(" "));
  return { topic, vocabulary, vectors: [...examples].flatMap((text) => text && text.includes(" ") ? [encode(text)] : []) };
});

const grammar = new Set(("what is are how why does do did doing was would could i we me my your our it this that a an the " +
  "for on of about to from with at in just please really actually exactly get have want need can will would am an thing sort " +
  "wer was wie ist sind hat kann macht ich wir mir es das ein eine einen einem die der den von fuer zu zur zum mit bei auf im " +
  "mein meine meinen meinem meiner dein deine eure unserer einen einem hinter eigentlich genau bitte noch muss moechte bekomme bekommen").split(" "));

export function matchGuideMeaning(question: string): { topic: SupportTopic; decision: "answer" | "confirm" } | null {
  const cleaned = question.slice(0, 500).replace(/^(?:(?:can|could|would) (?:you|someone) (?:please )?(?:walk me through|tell me|explain)|ich wuerde gerne wissen)\s+/i, "");
  const query = encode(cleaned);
  const lexical = matchSupportQuery(question);
  const scores = guides.map(({ topic, vectors, vocabulary }) => {
    let best = 0;
    for (const vector of vectors) {
      let dot = 0;
      for (let i = 0; i < dims; i++) dot += query[i]! * vector[i]!;
      best = Math.max(best, dot);
    }
    const agrees = lexical.bestMatch?.id === topic.id;
    return { topic, vocabulary, agrees, score: best + (agrees ? 0.075 : 0) };
  }).sort((a, b) => b.score - a.score);
  const best = scores[0]!;
  const margin = best.score - scores[1]!.score;
  if (best.score < 0.63) return null;

  const normalized = normalizeSupportText(cleaned);
  const terms = normalized.split(" ").filter((word) => word.length > 1 && !grammar.has(word));
  const covered = (word: string) => best.vocabulary.has(word) || (word.endsWith("s") && best.vocabulary.has(word.slice(0, -1)));
  const missing = terms.filter((word) => !covered(word));
  // Extra entities and qualifiers matter. E.g. “what is Parsory doing with
  // my credit card?” is not evidence for a generic product explanation.
  if (!terms.length || missing.length === terms.length) return null;
  // Distinct service names, acronyms and personal account facts must not be
  // silently treated as general product questions.
  if (/\b(?:my next (?:charge|payment|bill)|meine naechste (?:abbuchung|zahlung))\b/.test(normalized)) return null;
  const overview = best.topic.id === "sales-what-is-parsory" && /\b(parsory|your service|your product|eure software|euer produkt)\b/.test(normalized);
  const qualifier = (overview ? /\b(?:with|about|for|in|mit|wegen|ueber|fuer) (.+)/ : /\b(?:with|mit|wegen) (.+)/).exec(normalized)?.[1];
  if (qualifier && missing.some((term) => qualifier.split(" ").includes(term))) return null;
  const identifiers = question.match(/\b(?:[A-Z]{2,}[A-Z0-9]*|\d[\d.,%]*|[A-Za-z]+\d+[A-Za-z0-9]*)\b/g) ?? [];
  if (identifiers.some((id) => !best.vocabulary.has(id.toLowerCase()))) return null;

  const platforms: Record<string, RegExp> = {
    "integration-managed-storefront": /\b(?:shopify|webflow)\b/,
    "integration-wordpress": /\b(?:wordpress|woocommerce)\b/,
    "integration-nextjs": /\b(?:next\.?js|vercel)\b/,
  };
  if (platforms[best.topic.id] && !platforms[best.topic.id]!.test(normalized)) return null;
  if (overview && (missing.length === 0 || (missing.length === 1 && margin >= 0.045))
    && best.score >= 0.66 && margin >= 0.015) return { topic: best.topic, decision: "answer" };
  if (margin < 0.035) return null;
  const publicBillingGuide = (best.topic.id === "billing-invoices-vat" && /\b(receipts?|invoices?|beleg\w*|quittung\w*|rechnung\w*)\b/.test(normalized))
    || (best.topic.id === "billing-plans-compare" && /\b(pricing|tarife?|preisvergleich)\b/.test(normalized));
  const sensitive = (!publicBillingGuide && ["billing", "cancellation", "auth", "privacy"].includes(best.topic.category)) || best.topic.id === "product-security-privacy";
  const clearLead = best.score >= 0.80 && margin >= 0.05;
  const corroborated = best.agrees && best.score >= 0.73 && margin >= 0.12;
  const knownSubject = terms.some((term) => term !== "parsory" && best.topic.keywords.some((key) => key === term || key + "s" === term));
  const specific = knownSubject && best.score >= 0.64 && margin >= 0.10 && (best.agrees || missing.length <= 1);
  if (!sensitive && (specific || (missing.length <= 1 && (clearLead || corroborated) && (best.agrees || !missing.length)))) {
    return { topic: best.topic, decision: "answer" };
  }
  const hasSubject = terms.some((term) => term !== "parsory" && covered(term));
  if ((hasSubject || (best.topic.id === "sales-what-is-parsory" && terms.includes("parsory") && missing.length <= 1))
    && (best.agrees || best.score >= 0.7 || margin >= 0.10)) {
    return { topic: best.topic, decision: "confirm" };
  }
  return null;
}
