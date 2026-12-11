import type { SupportTicketCategory } from "@/db/schema";
import { GERMAN_ACTION_LABELS, GERMAN_ANSWERS } from "./knowledge-de";

export interface SupportActionLink {
  label: string;
  href: string;
  external?: boolean;
  emphasis?: "primary" | "secondary";
}

export interface SupportCodeSnippet {
  title: string;
  language: "json" | "bash" | "text";
  code: string;
}

export interface SupportTopic {
  id: string;
  category: SupportTicketCategory;
  title: string;
  shortQuestion: string;
  /** Optional German chip label shown when a reply's locale is "de" (display only; never used for matching). */
  shortQuestionDe?: string;
  summary: string;
  steps: readonly string[];
  note?: string;
  snippet?: SupportCodeSnippet;
  actions: readonly SupportActionLink[];
  relatedIds: readonly string[];
  /** Weighted bilingual (EN + DE) terms & error codes used by the deterministic matcher. */
  keywords: readonly string[];
  /** High-precision phrases that boost confidence directly. */
  phrases: readonly string[];
  defaultTicketSubject: string;
}

export const SUPPORT_TOPICS: readonly SupportTopic[] = [
  /* ---------------------- PRODUCT & CONVERSION --------------------------- */
  {
    id: "sales-what-is-parsory",
    category: "other",
    title: "What Parsory does for your website",
    shortQuestion: "What exactly does Parsory do?",
    shortQuestionDe: "Was macht Parsory genau?",
    summary:
      "Parsory shows what an AI assistant can read on your website. For example, shoppers might see a price that only appears after the page loads. The free scan shows you that gap. With Pro, Parsory can host a readable version alongside your existing site.",
    steps: [
      "Start with one public URL. The free report compares the original page response with the page after JavaScript runs. Look for an offer, a price or a contact link that matters to your customers.",
      "Read the finding and its evidence. The free report includes the first complete fix, so you can try a change and check the same page again.",
      "For work on your own site, unlock the ten-file kit and share it with your web partner. With Pro, you can have Parsory host a read-only agent endpoint for a monitored domain.",
    ],
    actions: [
      { label: "Run a Free 0 € Scan", href: "/", emphasis: "primary" },
      { label: "Explore Plans", href: "/pricing", emphasis: "secondary" },
    ],
    relatedIds: ["sales-sme-trades-non-technical", "sales-second-door-no-rebuild", "product-10-files-explained"],
    keywords: [
      "what is parsory",
      "was ist parsory",
      "was macht parsory",
      "about parsory",
      "ueber parsory",
      "explain",
      "erklaere",
      "overview",
      "ueberblick",
      "features",
      "funktionen",
      "capabilities",
      "sensory layer",
      "headless surface",
      "compiler",
      "generative ui",
      "agentic web",
      "smart glasses",
      "mission",
    ],
    phrases: [
      "what is parsory",
      "was ist parsory",
      "what does parsory do",
      "was macht parsory",
      "tell me about parsory",
      "how does parsory work",
      "how it works",
      "explain it in simple terms",
      "explain parsory",
      "was genau macht ihr",
      "einfach erklaert",
      "erzaehl mir von parsory",
      "all features",
      "alle funktionen",
    ],
    defaultTicketSubject: "General question about Parsory",
  },
  {
    id: "sales-sme-trades-non-technical",
    category: "other",
    title: "Where to start as a business owner",
    shortQuestion: "I'm not a developer. Can I still use Parsory?",
    shortQuestionDe: "Ich bin kein Entwickler. Kann ich Parsory trotzdem nutzen?",
    summary:
      "Start with a page that earns you enquiries, such as a service page. Give Parsory its public address. You can see whether the service name, price if published, and contact path appear in the report. That gives you a specific brief for whoever looks after your site.",
    steps: [
      "Open the free report and pick one important detail that the scan missed. The first complete fix is included.",
      "If your web partner will make the changes, send them the unlocked kit and the report URL. They can test the changes on a preview site and repeat the scan after publishing.",
      "If you prefer managed hosting, add the domain to your Pro dashboard. Parsory serves the agent endpoint from the latest completed public scan and offers weekly monitoring. Your team still owns the information on your website.",
    ],
    note: "Track enquiries, sales and profit in your own business records. The Parsory report measures technical access to the page.",
    actions: [
      { label: "Check Your Website Free (0 €)", href: "/", emphasis: "primary" },
      { label: "Compare Pass (8.99 €) & Pro (18.95 €)", href: "/pricing", emphasis: "secondary" },
    ],
    relatedIds: ["sales-managed-hosting", "integration-kit-deploy", "sales-business-outcomes"],
    keywords: [
      "handwerker",
      "handwerk",
      "elektriker",
      "elektrobude",
      "elektro",
      "solar",
      "photovoltaik",
      "monteur",
      "monteure",
      "techniker",
      "sanitaer",
      "shk",
      "dachdecker",
      "maler",
      "klempner",
      "baeckerei",
      "friseur",
      "restaurant",
      "laden",
      "betrieb",
      "gewerbe",
      "kmu",
      "mittelstand",
      "smb",
      "small business",
      "local business",
      "trades",
      "tradesperson",
      "electrician",
      "plumber",
      "contractor",
      "solar installer",
      "non-technical",
      "not a developer",
      "kein entwickler",
      "keine ahnung",
      "technik",
      "webmaster",
      "agentur weitergeben",
      "kunden",
      "kundschaft",
      "auftraege",
      "umsatz",
      "gewinn",
      "traffic",
      "sichtbar",
      "sichtbarkeit",
      "visible",
      "visibility",
      "2027",
      "untergehen",
      "zuruecklehnen",
      "uebernehmen",
      "customers",
      "leads",
      "revenue",
      "business owner",
      "geschaeftsfuehrer",
    ],
    phrases: [
      "nicht technisch",
      "kein entwickler",
      "not a developer",
      "small business",
      "local business",
      "mehr kunden",
      "mehr auftraege",
      "mehr traffic",
      "mehr umsatz",
      "more customers",
      "more traffic",
      "stay visible",
      "sichtbar bleiben",
      "bleib sichtbar",
      "fuer handwerker",
      "fuer betriebe",
      "ohne entwickler",
      "keine ahnung von technik",
      "in 2027",
    ],
    defaultTicketSubject: "Business & non-technical onboarding question",
  },
  {
    id: "product-scoring-10-checks",
    category: "scanner",
    title: "How Parsory's deterministic 0–100 score & 10 checks work",
    shortQuestion: "How is the 0–100 Agent Readability score calculated?",
    shortQuestionDe: "Wie wird der 0–100-Score berechnet?",
    summary:
      "The 0–100 readability score is the sum of ten checks. Each check shows its evidence, the points earned and the maximum. Three separate 0–100 pillar scores help you decide what to work on.",
    steps: [
      "Perception checks which text arrives before JavaScript runs, which crawlers the site permits and how the server responds.",
      "Structure checks metadata, structured data, page landmarks, headings and readable text.",
      "Operability examines machine-readable files, discovery protocols and callable capabilities. Use the individual check that changed to explain a difference between two scans.",
    ],
    actions: [
      { label: "Inspect a Live URL Free", href: "/", emphasis: "primary" },
      { label: "Read Full Technical Docs", href: "/api-docs", emphasis: "secondary" },
    ],
    relatedIds: ["scanner-ssr-gap-score", "product-10-files-explained", "sales-how-fast-results"],
    keywords: [
      "scoring",
      "algorithm",
      "formula",
      "10 checks",
      "100 points",
      "punkte",
      "berechnung",
      "berechnet",
      "pillars",
      "saeulen",
      "agent-blind",
      "agent-ready",
      "deterministic",
      "deterministisch",
      "weights",
      "gewichtung",
      "criteria",
      "kriterien",
    ],
    phrases: [
      "how is the score calculated",
      "wie wird der score berechnet",
      "10 checks",
      "scoring model",
      "3 pillars",
      "agent readability score",
    ],
    defaultTicketSubject: "Question about the 10-check scoring model",
  },
  {
    id: "product-10-files-explained",
    category: "integration",
    title: "What's inside the 10-file Headless Transformation Kit ZIP?",
    shortQuestion: "What exact files are inside the 10-file Headless Kit?",
    shortQuestionDe: "Welche Dateien stecken im 10-Dateien-Kit?",
    summary:
      "Every unlocked report compiles 10 concrete, host-agnostic, SHA-256 verified files tailored to your scanned domain and detected stack — ready to drop into your repo or hand directly to your AI coding IDE.",
    steps: [
      "Agent Manifests & Discovery: llms.txt (root summary), llms-full.txt (complete structured reference), well-known-mcp-server-card.json (SEP-1649), and well-known-api-catalog.json (RFC 9727 linkset+json).",
      "Executable starters include a read-only TypeScript MCP server and middleware for Markdown responses and discovery headers.",
      "Structured Data & Crawler Policy: schema-org.jsonld (sanitized Organization/WebSite/WebPage/Offer @graph) and robots-ai-patch.txt (explicit AI crawler Allow rules + Content-Signal).",
      "1-Prompt Deployment & Integrity: AI_IDE_FIX_PROMPT.md (tailored architect prompt for Cursor, Claude Code, Copilot & Antigravity) plus MANIFEST.sha256 checksums.",
    ],
    actions: [
      { label: "Unlock 3 Kits for 8.99 €", href: "/pricing", emphasis: "primary" },
      { label: "See Deployment Guide", href: "/support?topic=integration-kit-deploy", emphasis: "secondary" },
    ],
    relatedIds: ["integration-kit-deploy", "billing-plans-compare", "integration-hosted-mcp"],
    keywords: [
      "10 files",
      "10 dateien",
      "what files",
      "welche dateien",
      "included",
      "enthalten",
      "contents",
      "inhalt",
      "kit contents",
      "zip contents",
      "artifacts",
      "artefakte",
      "starter",
      "server-card",
      "api-catalog",
      "robots-ai-patch",
    ],
    phrases: [
      "what is in the zip",
      "what files are included",
      "welche dateien",
      "10 files",
      "10 dateien",
      "whats inside the kit",
    ],
    defaultTicketSubject: "Question about the 10-file Headless Kit contents",
  },
  {
    id: "product-stack-compatibility",
    category: "integration",
    title: "Choose an integration for your website",
    shortQuestion: "Does Parsory work with Shopify, WordPress, Next.js, Webflow, or custom stacks?",
    shortQuestionDe: "Läuft Parsory mit Shopify, WordPress, Next.js oder Webflow?",
    summary:
      "The scanner reads a public URL, so you can start on Shopify, WordPress, Webflow, Next.js or a custom site. How you publish the results depends on who controls the domain’s public files and response headers.",
    steps: [
      "On Next.js or another site with a deploy pipeline, give the unlocked kit to your developer to test in a preview deployment.",
      "On WordPress, ask your site manager which settings or plugins already publish structured data and who manages the web root.",
      "On Shopify or Webflow, ask your site partner which paths your plan can serve. A hosted Pro endpoint on Parsory works alongside the storefront and does not require access to its admin panel.",
    ],
    actions: [
      { label: "Test Your Site Free (0 €)", href: "/", emphasis: "primary" },
      { label: "Read Proxy & Rewrite Examples", href: "/api-docs", emphasis: "secondary" },
    ],
    relatedIds: [
      "integration-managed-storefront",
      "integration-wordpress",
      "integration-nextjs",
      "integration-hosted-mcp",
    ],
    keywords: [
      "stack",
      "stacks",
      "framework",
      "cms",
      "shopify",
      "wordpress",
      "woocommerce",
      "webflow",
      "framer",
      "wix",
      "squarespace",
      "nextjs",
      "next.js",
      "react",
      "vite",
      "vue",
      "nuxt",
      "astro",
      "angular",
      "svelte",
      "laravel",
      "django",
      "fastapi",
      "hetzner",
      "aws",
      "vercel",
      "netlify",
      "nginx",
      "compatible",
      "kompatibel",
      "supported",
      "unterstuetzt",
    ],
    phrases: [
      "work with shopify",
      "work with wordpress",
      "work with webflow",
      "work with woocommerce",
      "mit shopify",
      "mit wordpress",
      "mit webflow",
      "supported stacks",
      "which frameworks",
      "welche moeglichkeiten habe ich fuer die integration",
      "how do i integrate parsory",
    ],
    defaultTicketSubject: "Stack or CMS compatibility question",
  },
  {
    id: "product-security-privacy",
    category: "privacy",
    title: "What Parsory accesses during a scan",
    shortQuestion: "What access does Parsory need to my site?",
    shortQuestionDe: "Welche Zugriffsrechte braucht Parsory für meine Website?",
    summary:
      "For a scan, share a publicly reachable page address. Parsory fetches the page and renders it in an isolated browser. You keep control of your CMS, hosting and billing credentials.",
    steps: [
      "Use a public service or product page that you are comfortable having scanned. Keep passwords, private links, API keys and customer data out of your question.",
      "Parsory checks network destinations and redirects, blocks private network targets, and restricts the scanner to web ports 80 and 443.",
      "The privacy notice describes data handling and service providers. For a question about a specific account or a deletion request, use the support form.",
    ],
    actions: [
      { label: "Read Privacy Policy (/datenschutz)", href: "/datenschutz", emphasis: "primary" },
      { label: "View Legal Notice (/impressum)", href: "/impressum", emphasis: "secondary" },
    ],
    relatedIds: [
      "privacy-gdpr-request",
      "sales-second-door-no-rebuild",
    ],
    keywords: [
      "secure",
      "security",
      "sicherheit",
      "sicher",
      "germany",
      "deutschland",
      "berlin",
      "eu",
      "orchspire",
      "compliance",
      "rechtskonform",
      "tracker",
      "tracking",
      "google fonts",
      "ssrf",
      "sandbox",
      "safe",
      "trust",
      "credentials",
      "passwort",
      "password",
      "zugangsdaten",
      "kundendaten",
    ],
    phrases: [
      "is parsory safe",
      "what access do you need",
      "passwort fuer meinen shop",
      "braucht ihr mein passwort",
      "sicher fuer meinen shop",
      "sicher fuer meine website",
      "gdpr compliant",
      "dsgvo konform",
      "made in germany",
      "who built parsory",
      "wer steckt hinter",
    ],
    defaultTicketSubject: "Security or EU compliance inquiry",
  },
  {
    id: "product-badges-reports",
    category: "integration",
    title: "Dynamic SVG Readiness Badges & shareable public reports",
    shortQuestion: "Can I embed a live Agent-Readability SVG badge in my README or site?",
    shortQuestionDe: "Kann ich ein Live-SVG-Badge einbetten?",
    summary:
      "A completed public scan can supply a domain badge at /api/badge/<domain>. Link it to the public domain report so a reader can check the score and its evidence.",
    steps: [
      "Complete a public scan of the domain and open its public domain report.",
      "Embed the badge URL in your README or website. Open it after a later public scan to verify the updated result.",
    ],
    snippet: {
      title: "Embed live Parsory SVG badge in Markdown",
      language: "text",
      code: "[![Parsory Agent Readability](https://parsory.com/api/badge/yourdomain.com)](https://parsory.com/domain/yourdomain.com)",
    },
    actions: [
      { label: "View Badge Docs on /api-docs", href: "/api-docs", emphasis: "primary" },
      { label: "Run a Scan First", href: "/", emphasis: "secondary" },
    ],
    relatedIds: ["integration-ci-api", "product-scoring-10-checks"],
    keywords: [
      "badge",
      "badges",
      "svg",
      "readme",
      "github",
      "embed",
      "einbetten",
      "share",
      "teilen",
      "permalink",
      "public report",
      "shield",
    ],
    phrases: [
      "svg badge",
      "readme badge",
      "embed badge",
      "share report",
      "badge einbetten",
    ],
    defaultTicketSubject: "Question about SVG badges or public reports",
  },
  {
    id: "product-roadmap",
    category: "other",
    title: "What ships today and what is on the roadmap?",
    shortQuestion: "What's coming next on the Parsory roadmap?",
    shortQuestionDe: "Was kommt als Nächstes auf der Roadmap?",
    summary:
      "Today you can inspect a public page, unlock its ten-file kit, or use Pro to run a hosted, read-only MCP endpoint. The public roadmap tracks what the team is building next.",
    steps: [
      "Use the pricing page to check what each plan includes today.",
      "The public roadmap places deeper multi-page scanning and competitor benchmarks in a future release. It also lists custom-domain hosting and citation telemetry as planned.",
      "Choose a plan based on its current features. Roadmap milestones describe development targets.",
    ],
    actions: [
      { label: "Explore Interactive 3D Roadmap", href: "/roadmap", emphasis: "primary" },
      { label: "Compare Live v1.0 Plans", href: "/pricing", emphasis: "secondary" },
    ],
    relatedIds: ["sales-what-is-parsory", "billing-plans-compare"],
    keywords: [
      "roadmap",
      "future",
      "zukunft",
      "planned",
      "geplant",
      "coming soon",
      "next",
      "v1.1",
      "v2.0",
      "v3.0",
      "cli",
      "github app",
      "horizon",
      "vision",
    ],
    phrases: [
      "whats on the roadmap",
      "product roadmap",
      "coming next",
      "was kommt als naechstes",
      "future features",
    ],
    defaultTicketSubject: "Roadmap or feature suggestion",
  },

  {
    id: "sales-business-outcomes",
    category: "other",
    title: "What you can measure for your business",
    shortQuestion: "How will I know if this helps my business?",
    shortQuestionDe: "Woran erkenne ich, was es meinem Geschäft bringt?",
    summary:
      "Pick one offer you want customers to find. Parsory shows whether a tool can read its name, price and contact link from the public page. You can compare the same details after a change. For enquiries and sales, the evidence comes from your own analytics and order records.",
    steps: [
      "Record what the first scan finds about that offer. Choose one missing or incorrect detail and review the evidence for it.",
      "After publishing a fix, rescan the same URL. On a hosted Pro endpoint, also call get_overview or get_pricing and compare the answer with your page.",
      "Track referrals, enquiries and orders separately over time. A readability score cannot predict revenue, an assistant’s recommendations or what share of internet traffic agents will account for in 2027.",
    ],
    actions: [
      { label: "Check an offer page", href: "/", emphasis: "primary" },
      { label: "See how scoring works", href: "/support?topic=product-scoring-10-checks", emphasis: "secondary" },
    ],
    relatedIds: ["sales-what-is-parsory", "sales-sme-trades-non-technical", "product-scoring-10-checks"],
    keywords: ["profit", "gewinn", "umsatz", "revenue", "sales", "traffic", "roi", "rankings", "referrals", "recommendations", "benefits", "wirtschaftlich", "anfragen", "forecast", "prognose", "2027", "internetverkehrs", "internettraffics", "agenten", "gewinnung"],
    phrases: ["mehr umsatz", "more sales", "sales increase", "increase revenue", "guarantee more customers", "guaranteed rankings", "wieviel traffic", "mehr gewinn", "more profit", "agent traffic", "traffic in 2027", "internet traffic", "measure results", "helps my business", "was bringt mir das", "kunden gewinnen", "meinem geschaeft bringt"],
    defaultTicketSubject: "Measuring business outcomes with Parsory",
  },

  /* ---------------------- PRE-SALES / CONVERSION ------------------------- */
  {
    id: "sales-managed-hosting",
    category: "other",
    title: "What Parsory takes care of",
    shortQuestion: "Can Parsory handle the technical setup for me?",
    shortQuestionDe: "Was übernimmt Parsory für meinen Betrieb?",
    summary: "You keep looking after the offer on your website. With Pro Continuous, Parsory hosts a separate, read-only address where compatible assistants can look up that offer. Each completed public scan updates what the address serves.",
    steps: [
      "Try a free scan of a page you know well. Look for an important detail, such as a service name or price, in the report.",
      "If you want us to host it, add the domain to your Pro dashboard. After the first completed public scan, open its MCP endpoint and check what it returns. Use weekly monitoring for recurring checks.",
      "Your web partner handles any edits you want to make on your own site. They can use the unlocked kit to publish discovery files, and verify those changes with a fresh scan.",
    ],
    actions: [
      { label: "See the hosted example", href: "/api-docs#hosted-surfaces", emphasis: "primary" },
      { label: "Compare plans", href: "/pricing", emphasis: "secondary" },
    ],
    relatedIds: ["integration-hosted-mcp", "sales-business-outcomes", "product-security-privacy"],
    keywords: ["hands-off", "managed hosting", "maintenance", "uebernehmt", "abnehmen", "kuemmert", "zuruecklehnen", "pflege", "hosting uebernehmen", "demo", "beispiel"],
    phrases: ["handle it for me", "take care of", "set it up for me", "manage it for me", "done for me", "do it for me", "see a demo", "show me an example", "beispiel sehen", "wer kuemmert sich", "einrichtung abnehmen", "ihr kuemmert euch", "was uebernehmt ihr", "was uebernimmt parsory"],
    defaultTicketSubject: "Hosted setup for my business",
  },
  {
    id: "sales-second-door-no-rebuild",
    category: "other",
    title: "Keep your current website and hosting",
    shortQuestion: "Do I have to rebuild my website or change my host?",
    shortQuestionDe: "Muss ich meine Website umbauen oder den Hoster wechseln?",
    summary:
      "You can keep your storefront, domain and host. Parsory can serve a separate, read-only endpoint on parsory.com so an assistant can look up information from your site.",
    steps: [
      "Run the free scan on the existing site. It reads a public page without requiring a CMS login.",
      "For the hosted option, add the domain to your Pro dashboard and complete a public scan. You can open the endpoint on parsory.com to inspect what it serves.",
      "To publish the files under your own domain, unlock the kit. Your web partner controls which files to deploy and can review changes before publishing.",
    ],
    actions: [
      { label: "Inspect Your URL Free (0 €)", href: "/", emphasis: "primary" },
      { label: "Compare Plans (8.99 € / 18.95 €)", href: "/pricing", emphasis: "secondary" },
    ],
    relatedIds: ["sales-why-not-free-checkers", "sales-how-fast-results", "billing-plans-compare"],
    keywords: [
      "rebuild",
      "neu bauen",
      "umbauen",
      "second door",
      "host",
      "hosting",
      "dns",
      "cdn",
      "lock-in",
      "shopify",
      "wordpress",
      "webflow",
      "vercel",
      "nextjs",
      "existing website",
      "bestehende website",
      "kaputt",
      "disruption",
      "how does it work",
      "wie funktioniert",
    ],
    phrases: [
      "rebuild my website",
      "website neu bauen",
      "change my host",
      "dns aendern",
      "how does parsory work",
      "wie funktioniert parsory",
      "second door",
      "no rebuild",
    ],
    defaultTicketSubject: "Pre-sales question about stack compatibility",
  },
  {
    id: "sales-why-not-free-checkers",
    category: "other",
    title: "Why Parsory instead of free header checkers or CDN-locked tools?",
    shortQuestion: "How is Parsory different from free checkers or Cloudflare?",
    shortQuestionDe: "Was unterscheidet Parsory von Gratis-Checkern oder Cloudflare?",
    summary:
      "If you already check headers, Parsory answers a different question. Which parts of the offer appear in the original response, which appear only after JavaScript runs, and what can an assistant actually query?",
    steps: [
      "The free report compares raw HTML with a rendered browser view and shows the most important fix.",
      "An unlocked report adds a portable kit with checksums, so your team can inspect and deploy its files on your host.",
      "Pro adds a hosted, read-only MCP endpoint and weekly monitoring for up to five domains. The pricing page lists the current plan limits.",
    ],
    actions: [
      { label: "See Full Comparison on /pricing", href: "/pricing", emphasis: "primary" },
      { label: "Inspect Live Showcase MCP", href: "/api-docs", emphasis: "secondary" },
    ],
    relatedIds: ["billing-plans-compare", "sales-second-door-no-rebuild", "integration-hosted-mcp"],
    keywords: [
      "compare",
      "comparison",
      "vergleich",
      "difference",
      "unterschied",
      "why parsory",
      "warum parsory",
      "isitagentready",
      "cloudflare",
      "free checker",
      "worth it",
      "lohnt sich",
      "benefit",
      "vorteil",
      "vorteile",
      "alternative",
      "competitor",
      "roi",
    ],
    phrases: [
      "why parsory",
      "warum parsory",
      "different from cloudflare",
      "vs cloudflare",
      "statt cloudflare",
      "free checker",
      "is it worth it",
      "lohnt sich parsory",
    ],
    defaultTicketSubject: "Question about Parsory capabilities & comparison",
  },
  {
    id: "sales-how-fast-results",
    category: "other",
    title: "Your first result and how to verify the change",
    shortQuestion: "When will I see my first result?",
    shortQuestionDe: "Wie schnell wird meine Website agent-ready?",
    summary:
      "Your first result is the report once the scan finishes. It gives you a baseline for that URL. After a change goes live, a fresh scan lets you compare the same finding and see whether the change reached the public page.",
    steps: [
      "Run a free scan of a page with a known offer. Review the heading, extracted information and top blocker.",
      "If someone manages your website, send them that finding. Deployment time depends on the change and their release process.",
      "For a hosted setup, add the domain to Pro, complete a public scan, then inspect the endpoint. For a change on your own host, rescan the original URL after deployment.",
    ],
    actions: [
      { label: "Run Free Scan Now (0 €)", href: "/", emphasis: "primary" },
      { label: "View Pass & Pro Plans", href: "/pricing", emphasis: "secondary" },
    ],
    relatedIds: ["sales-second-door-no-rebuild", "integration-kit-deploy", "billing-plans-compare"],
    keywords: [
      "fast",
      "quick",
      "schnell",
      "how long",
      "wie lange",
      "setup time",
      "einrichten",
      "start",
      "getting started",
      "loslegen",
      "agent-ready",
      "agent ready",
      "improve",
      "verbessern",
      "results",
      "ergebnis",
      "onboarding",
    ],
    phrases: [
      "how fast",
      "wie schnell",
      "how long does it take",
      "wie lange dauert",
      "get started",
      "know it worked",
      "check the result",
      "erfolg pruefen",
      "agent ready",
      "make my site agent ready",
    ],
    defaultTicketSubject: "Getting started with Parsory",
  },

  /* ----------------------------- BILLING --------------------------------- */
  {
    id: "billing-invoices-vat",
    category: "billing",
    title: "Download PDF invoices & § 19 UStG VAT details",
    shortQuestion: "Where do I download my invoice or PDF receipt?",
    shortQuestionDe: "Wo lade ich meine Rechnung als PDF herunter?",
    summary:
      "Sign in with the email you used at checkout, open your dashboard and select Manage Billing to find available invoice PDFs in the Stripe Billing Portal.",
    steps: [
      "Select the invoice for the charge you want and download its PDF.",
      "The pricing page explains how Parsory applies § 19 UStG. For a missing invoice, use the billing support form and include the purchase date.",
    ],
    note: "Need a company name or billing address added to a future invoice? Update it directly inside the Stripe Billing Portal before your next renewal.",
    actions: [
      { label: "Open Dashboard & Billing Portal", href: "/dashboard", emphasis: "primary" },
      { label: "View Pricing & § 19 UStG Details", href: "/pricing", emphasis: "secondary" },
    ],
    relatedIds: ["billing-credits-missing", "cancel-subscription", "billing-plans-compare"],
    keywords: [
      "invoice",
      "invoices",
      "receipt",
      "pdf",
      "rechnung",
      "rechnungen",
      "quittung",
      "beleg",
      "belege",
      "vat",
      "mwst",
      "ust",
      "ustg",
      "19",
      "kleinunternehmer",
      "steuernummer",
      "gobd",
      "billing",
      "portal",
      "stripe",
      "tax",
      "steuer",
      "adresse",
      "firmenadresse",
      "payment",
      "zahlung",
    ],
    phrases: [
      "download invoice",
      "rechnung herunterladen",
      "wo ist meine rechnung",
      "pdf invoice",
      "19 ustg",
      "no vat",
      "mehrwertsteuer",
      "billing portal",
      "stripe receipt",
    ],
    defaultTicketSubject: "Invoice or billing receipt inquiry",
  },
  {
    id: "billing-credits-missing",
    category: "billing",
    title: "Payment succeeded, but unlocks or Pro status aren't visible yet",
    shortQuestion: "I paid, why don't I see my 3 unlocks or Pro status?",
    shortQuestionDe: "Bezahlt, aber keine Freischaltungen oder kein Pro-Status?",
    summary:
      "The payment confirmation from Stripe updates the account linked to checkout. If your balance has not changed, start by checking the email address and reloading your dashboard.",
    steps: [
      "Sign in with the account used at checkout and refresh the dashboard. A Pass adds three credits, which you spend when unlocking reports.",
      "If the purchase is still missing, send a billing ticket with the purchase date and the email on the receipt. Keep payment-card details out of the ticket.",
    ],
    actions: [
      { label: "Check Dashboard Balance", href: "/dashboard", emphasis: "primary" },
      { label: "Check System Status", href: "/status", emphasis: "secondary" },
    ],
    relatedIds: ["billing-invoices-vat", "auth-otp-missing", "billing-plans-compare"],
    keywords: [
      "credit",
      "credits",
      "unlock",
      "unlocks",
      "missing",
      "paid",
      "bezahlt",
      "guthaben",
      "freischaltung",
      "freigeschaltet",
      "webhook",
      "checkout",
      "nicht sichtbar",
      "fehlt",
      "still locked",
      "gesperrt",
    ],
    phrases: [
      "paid but",
      "already paid",
      "credits missing",
      "unlocks not showing",
      "habe bezahlt",
      "nicht freigeschaltet",
      "still locked",
      "pro not active",
    ],
    defaultTicketSubject: "Completed payment not reflected on account",
  },
  {
    id: "billing-plans-compare",
    category: "billing",
    title: "Comparing Free (0 €), Headless Kit Pass (8.99 €) & Pro Continuous (18.95 €/mo)",
    shortQuestion: "What is included in each plan and do Pass unlocks expire?",
    shortQuestionDe: "Was enthalten die Pläne – und verfallen Pass-Freischaltungen?",
    summary:
      "Start at 0 € to see the evidence and the first fix. The 8.99 € one-time Pass gives you three report unlocks for self-hosting. Choose Pro Continuous at 18.95 € per month if you want Parsory to host and monitor up to five domains.",
    steps: [
      "Free includes the scores and findings, the first complete fix, a five-line preview and the kit’s file list.",
      "Each Pass credit unlocks one report, its remaining fixes, full llms.txt, raw JSON and ten-file kit. The three credits do not expire.",
      "Pro includes unlimited unlocks on monitored projects, hosted agent endpoints, weekly monitoring, CI/CD API keys and Pro Remote MCP. Manage the subscription in your dashboard.",
    ],
    actions: [
      { label: "Compare Plans on /pricing", href: "/pricing", emphasis: "primary" },
      { label: "Explore API & MCP Docs", href: "/api-docs", emphasis: "secondary" },
    ],
    relatedIds: ["agency-custom-b2b", "billing-invoices-vat", "integration-hosted-mcp"],
    keywords: [
      "price",
      "pricing",
      "cost",
      "costs",
      "kostet",
      "tarif",
      "tarife",
      "plan",
      "plans",
      "preis",
      "preise",
      "kosten",
      "abo",
      "subscription",
      "difference",
      "unterschied",
      "expire",
      "verfallen",
      "ablauf",
      "tier",
      "upgrade",
      "downgrade",
      "domains",
      "5 domains",
      "einmalzahlung",
      "one-time",
      "unlocks",
      "pass",
      "pro",
      "8.99",
      "8,99",
      "18.95",
      "18,95",
      "headless kit pass",
      "pro continuous",
    ],
    phrases: [
      "pass or pro",
      "what will this cost",
      "how much is it",
      "how much does it cost",
      "was kostet das",
      "was kostet parsory",
      "pass vs pro",
      "pass oder pro",
      "pro or pass",
      "pro vs pass",
      "8.99 or 18.95",
      "8,99 oder 18,95",
      "do unlocks expire",
      "unlocks expire",
      "pass expire",
      "pass unlocks",
      "headless kit pass",
      "do credits expire",
      "verfallen credits",
      "difference between",
      "was kostet",
      "how much",
      "which plan",
      "welcher tarif",
    ],
    defaultTicketSubject: "Plan or pricing question",
  },

  /* --------------------------- CANCELLATION ------------------------------ */
  {
    id: "cancel-subscription",
    category: "cancellation",
    title: "Cancel Pro Continuous subscription (§ 312k BGB)",
    shortQuestion: "How do I cancel my Pro Continuous subscription?",
    shortQuestionDe: "Wie kündige ich Pro Continuous?",
    summary:
      "You can manage a Pro cancellation in the Stripe Billing Portal or use the cancellation page without signing in.",
    steps: [
      "Open the cancellation page, give the subscription email, choose the type of cancellation and review the details before confirming.",
      "Alternatively, sign in and open Manage Billing in the dashboard. Check the effective date in your cancellation confirmation.",
    ],
    actions: [
      { label: "Cancel Subscription Now (/kuendigen)", href: "/kuendigen", emphasis: "primary" },
      { label: "Open Dashboard Billing Portal", href: "/dashboard", emphasis: "secondary" },
    ],
    relatedIds: ["withdrawal-refund", "billing-invoices-vat"],
    keywords: [
      "cancel",
      "cancellation",
      "unsubscribe",
      "kuendigen",
      "kuendigung",
      "abo",
      "beenden",
      "stop",
      "312k",
      "bgb",
      "subscription",
      "verlaengerung",
      "renewal",
      "terminate",
      "termination",
    ],
    phrases: [
      "cancel subscription",
      "abo kuendigen",
      "vertrag kuendigen",
      "312k bgb",
      "stop billing",
      "cancel pro",
      "cancel my plan",
    ],
    defaultTicketSubject: "Pro Continuous cancellation inquiry",
  },
  {
    id: "withdrawal-refund",
    category: "cancellation",
    title: "Right of withdrawal (Widerrufsrecht) & refund policy",
    shortQuestion: "Can I withdraw from a purchase or request a refund?",
    shortQuestionDe: "Kann ich widerrufen oder eine Erstattung erhalten?",
    summary:
      "The bilingual withdrawal notice explains the terms for consumers and includes the withdrawal form. Use it for the rules that apply to your purchase.",
    steps: [
      "Open the withdrawal notice and follow the instructions for submitting your declaration.",
      "If the issue is a duplicate payment or a missing purchase, send the account email and purchase date through the billing support form.",
    ],
    actions: [
      { label: "Read Statutory Withdrawal Notice (/widerruf)", href: "/widerruf", emphasis: "primary" },
      { label: "Cancel Recurring Subscription (/kuendigen)", href: "/kuendigen", emphasis: "secondary" },
    ],
    relatedIds: ["cancel-subscription", "billing-credits-missing"],
    keywords: [
      "refund",
      "money back",
      "widerruf",
      "widerrufen",
      "widerrufsrecht",
      "withdrawal",
      "erstattung",
      "rueckerstattung",
      "geld zurueck",
      "356",
      "355",
      "312g",
      "duplicate",
      "doppelt",
      "chargeback",
      "storno",
    ],
    phrases: [
      "request a refund",
      "money back",
      "geld zurueck",
      "widerruf erklaeren",
      "right of withdrawal",
      "charged twice",
      "doppelt abgebucht",
    ],
    defaultTicketSubject: "Withdrawal or refund inquiry",
  },

  /* ----------------------------- AUTH / OTP ------------------------------ */
  {
    id: "auth-otp-missing",
    category: "auth",
    title: "6-digit sign-in OTP email didn't arrive",
    shortQuestion: "My 6-digit login code isn't arriving — how do I fix it?",
    shortQuestionDe: "Mein 6-stelliger Login-Code kommt nicht an – was tun?",
    summary:
      "Sign-in uses a six-digit code sent to the email address you entered. Check that address and its spam or quarantine folder first.",
    steps: [
      "Check the spelling of your address and search your inbox for Parsory.",
      "Use the most recently requested code. Repeated requests may be rate-limited.",
      "If delivery still fails, include the time of the request in your support ticket. Keep the code itself private.",
    ],
    actions: [
      { label: "Check System Status (/status)", href: "/status", emphasis: "primary" },
      { label: "Return to Home & Sign In", href: "/", emphasis: "secondary" },
    ],
    relatedIds: ["auth-anonymous-scans", "privacy-gdpr-request"],
    keywords: [
      "otp",
      "code",
      "login",
      "signin",
      "sign-in",
      "anmelden",
      "einloggen",
      "verification",
      "verifizierung",
      "email",
      "mail",
      "spam",
      "resend",
      "noreply",
      "password",
      "passwort",
      "kommt nicht",
      "not arriving",
      "expired",
      "abgelaufen",
      "invalid code",
    ],
    phrases: [
      "otp not arriving",
      "code not received",
      "code kommt nicht",
      "kein code",
      "cannot log in",
      "cant sign in",
      "kann mich nicht einloggen",
      "forgot password",
    ],
    defaultTicketSubject: "6-digit sign-in OTP delivery issue",
  },
  {
    id: "auth-anonymous-scans",
    category: "auth",
    title: "Claiming anonymous scans after signing in",
    shortQuestion: "Where did the scan I ran before signing in go?",
    shortQuestionDe: "Wo ist mein Scan von vor dem Login?",
    summary:
      "When public scanning is available, you can scan before creating an account. Sign in by email in the same browser to link reports associated with its anonymous scan cookie to your dashboard.",
    steps: [
      "Use the same browser profile and keep its Parsory cookie until you verify the six-digit sign-in code.",
      "If you used another device or removed the cookie, open your saved report link or repeat the scan while signed in.",
    ],
    actions: [
      { label: "Open Dashboard", href: "/dashboard", emphasis: "primary" },
      { label: "Run a New Scan", href: "/", emphasis: "secondary" },
    ],
    relatedIds: ["auth-otp-missing", "scanner-rescan-cache"],
    keywords: [
      "anonymous",
      "anonym",
      "lost scan",
      "history",
      "verlauf",
      "dashboard",
      "missing scan",
      "cookie",
      "anon",
      "claim",
      "verknuepfen",
      "weg",
      "verschwunden",
    ],
    phrases: [
      "anonymous scan",
      "scan disappeared",
      "scan ist weg",
      "where is my scan",
      "link scan to account",
    ],
    defaultTicketSubject: "Missing scan in Dashboard history",
  },

  /* ------------------------------ SCANNER -------------------------------- */
  {
    id: "scanner-failed-tls-waf",
    category: "scanner",
    title: "Scan failed: TLS/SSL alert, HTTP 403/WAF, timeout, or SSRF block",
    shortQuestion: "Why did my domain scan fail with an error?",
    shortQuestionDe: "Warum ist mein Scan fehlgeschlagen?",
    summary:
      "The error shown in the report is the best starting point. Check the public URL and compare its response with the reported failure.",
    steps: [
      "For a TLS error, have your host check the certificate, expiry date and full certificate chain for the exact hostname.",
      "For a 403 or browser challenge, check your security logs for the scan time. Public pages may respond differently to automated requests.",
      "For a blocked network address, use a publicly reachable URL on port 80 or 443. For a timeout or 5xx, check the origin response and the Parsory status page.",
    ],
    snippet: {
      title: "Verify public TLS & HTTP headers from your terminal",
      language: "bash",
      code: "curl -sS -I https://yourdomain.com/\n# Expect: HTTP/2 200 (or 301 -> https://...) with valid TLS cert",
    },
    actions: [
      { label: "Check Parsory System Status", href: "/status", emphasis: "primary" },
      { label: "Retry Scan on Homepage", href: "/", emphasis: "secondary" },
    ],
    relatedIds: ["scanner-ssr-gap-score", "scanner-rescan-cache"],
    keywords: [
      "fail",
      "failed",
      "error",
      "fehler",
      "fehlgeschlagen",
      "tls",
      "ssl",
      "eproto",
      "cert",
      "certificate",
      "zertifikat",
      "403",
      "401",
      "400",
      "502",
      "503",
      "504",
      "429",
      "waf",
      "cloudflare",
      "bot",
      "blocked",
      "blockiert",
      "timeout",
      "ssrf",
      "localhost",
      "tailscale",
      "private ip",
      "dns",
      "enotfound",
      "econnrefused",
    ],
    phrases: [
      "scan failed",
      "scan fehlgeschlagen",
      "ssl alert",
      "eproto",
      "403 forbidden",
      "waf blocked",
      "ssrf blocked",
      "private ip",
      "timed out",
    ],
    defaultTicketSubject: "Domain scan failed with error",
  },
  {
    id: "scanner-ssr-gap-score",
    category: "scanner",
    title: "Low score or SSR Hydration Gap even though the site looks fine in Chrome",
    shortQuestion: "Why is my Agent Readability or SSR score low?",
    shortQuestionDe: "Warum ist mein Score oder SSR-Wert niedrig?",
    summary:
      "Your browser may add text after JavaScript runs. The report compares that rendered text with the original HTML. A gap means a reader that only fetches the HTML may miss part of the page.",
    steps: [
      "Pick a service name or price and compare the raw and rendered views in your report.",
      "If this detail appears only in the rendered view, ask your site manager about serving the essential text in the initial response.",
      "After publishing, rescan the same page. Check the specific finding alongside the three scores.",
    ],
    actions: [
      { label: "How to Deploy the Headless Kit", href: "/support?topic=integration-kit-deploy", emphasis: "primary" },
      { label: "View API & Scoring Docs", href: "/api-docs", emphasis: "secondary" },
    ],
    relatedIds: ["integration-kit-deploy", "scanner-rescan-cache", "integration-hosted-mcp"],
    keywords: [
      "score",
      "low score",
      "niedrig",
      "punkte",
      "ssr",
      "hydration",
      "spa",
      "react",
      "vite",
      "next",
      "javascript",
      "raw html",
      "perception",
      "structure",
      "operability",
      "json-ld",
      "schema",
      "llms.txt",
      "crawlers",
      "gptbot",
      "claudebot",
      "robots",
    ],
    phrases: [
      "low score",
      "ssr gap",
      "hydration gap",
      "why is my score",
      "warum ist mein score",
      "improve score",
      "score verbessern",
    ],
    defaultTicketSubject: "Question about deterministic score or SSR findings",
  },
  {
    id: "scanner-rescan-cache",
    category: "scanner",
    title: "Deployed fixes, but Parsory still shows an older score",
    shortQuestion: "How do I force a fresh re-scan after deploying my fixes?",
    shortQuestionDe: "Wie erzwinge ich nach dem Deploy einen frischen Scan?",
    summary:
      "Repeat public requests can reuse a cached report. After publishing a fix, use the rescan control in the original report to request a fresh check for the same URL.",
    steps: [
      "Open the public page or file you changed and check its contents. A CDN may still be serving an earlier version.",
      "In the report, select Rescan this URL. Compare the same finding once the new scan completes.",
    ],
    actions: [
      { label: "Open Dashboard to Re-Scan", href: "/dashboard", emphasis: "primary" },
      { label: "Run New Scan", href: "/", emphasis: "secondary" },
    ],
    relatedIds: ["integration-kit-deploy", "scanner-ssr-gap-score"],
    keywords: [
      "cache",
      "cached",
      "old score",
      "rescan",
      "re-scan",
      "refresh",
      "neu scannen",
      "aktualisieren",
      "24h",
      "24 hours",
      "stale",
      "veraltet",
      "deployed",
    ],
    phrases: [
      "still shows old",
      "force rescan",
      "neu scannen",
      "clear cache",
      "old score",
      "alte punktzahl",
    ],
    defaultTicketSubject: "Stale scan result after deploying fixes",
  },

  /* ---------------------------- INTEGRATION ------------------------------ */
  {
    id: "integration-managed-storefront",
    category: "integration",
    title: "Set up a Shopify or Webflow storefront",
    shortQuestion: "How do I set up Parsory on Shopify or Webflow?",
    shortQuestionDe: "Wie richte ich Parsory für Shopify oder Webflow ein?",
    summary:
      "Start with a published product or service page. If you have limited access to the storefront’s files, Parsory can host a read-only endpoint for the domain on Pro. The endpoint stays on parsory.com alongside your storefront.",
    steps: [
      "Scan the page and check the product name, price and contact or purchase link against the live storefront.",
      "For hosted setup, add the domain to your Pro dashboard. After a completed public scan, open its MCP endpoint and try get_pricing to see which pricing signals were found.",
      "For self-hosting, give the unlocked kit to your Shopify theme developer or Webflow site manager. Ask which root paths and response headers they can publish for your specific setup before deploying.",
    ],
    actions: [
      { label: "Open the hosted setup guide", href: "/support?topic=integration-hosted-mcp", emphasis: "primary" },
      { label: "Check my storefront", href: "/", emphasis: "secondary" },
    ],
    relatedIds: ["integration-hosted-mcp", "integration-kit-deploy", "billing-plans-compare"],
    keywords: ["shopify", "webflow", "storefront", "theme liquid", "hosted storefront"],
    phrases: ["set up shopify", "shopify setup", "on shopify", "auf shopify", "shopify einrichten", "shopify integrieren", "set up webflow", "webflow setup", "on webflow", "auf webflow", "webflow einrichten", "webflow integrieren"],
    defaultTicketSubject: "Shopify or Webflow integration",
  },
  {
    id: "integration-wordpress",
    category: "integration",
    title: "Set up a WordPress or WooCommerce site",
    shortQuestion: "How do I integrate Parsory into WordPress?",
    shortQuestionDe: "Wie richte ich Parsory für WordPress ein?",
    summary:
      "Start with a live WordPress page or WooCommerce product. Its free scan shows which details your theme and plugins already publish. That helps your site manager decide what to add.",
    steps: [
      "Check the structured data in the report against the product or service page. When a plugin already publishes the offer, review that output before adding a second copy.",
      "For self-hosting, hand the unlocked kit to the person managing your theme and web root. Ask them to test the discovery files and structured data on staging.",
      "Open the published files and rescan the page after release. If your hosting plan restricts root files, the hosted Pro endpoint is a separate option.",
    ],
    actions: [
      { label: "Open the kit guide", href: "/support?topic=integration-kit-deploy", emphasis: "primary" },
      { label: "Check my WordPress page", href: "/", emphasis: "secondary" },
    ],
    relatedIds: ["integration-kit-deploy", "integration-hosted-mcp", "scanner-rescan-cache"],
    keywords: ["wordpress", "woocommerce", "wp head", "wp_head"],
    phrases: ["wordpress setup", "on wordpress", "into wordpress", "auf wordpress", "wordpress einrichten", "wordpress integrieren", "woocommerce setup", "on woocommerce", "auf woocommerce"],
    defaultTicketSubject: "WordPress or WooCommerce integration",
  },
  {
    id: "integration-nextjs",
    category: "integration",
    title: "Integrate with Next.js on Vercel or your own host",
    shortQuestion: "How do I set up Parsory on Next.js or Vercel?",
    shortQuestionDe: "Wie richte ich Parsory für Next.js oder Vercel ein?",
    summary:
      "Scan a published Next.js page first. A preview deployment lets your developer verify the unlocked kit against your app’s routes and Next.js version before releasing it.",
    steps: [
      "Place the kit’s static discovery files in the app’s public directory at the paths specified in AI_IDE_FIX_PROMPT.md.",
      "Review any existing request handling and structured data before applying the kit’s suggestions. Test the ordinary page and machine-readable responses on the same preview deployment.",
      "Once deployed, open the live discovery paths, rescan the original URL and compare its findings. This works with a self-hosted Next.js app as well as Vercel.",
    ],
    actions: [
      { label: "Open the kit guide", href: "/support?topic=integration-kit-deploy", emphasis: "primary" },
      { label: "Read the integration docs", href: "/api-docs", emphasis: "secondary" },
    ],
    relatedIds: ["integration-kit-deploy", "scanner-ssr-gap-score", "integration-hosted-mcp"],
    keywords: ["nextjs", "next.js", "vercel", "next js setup", "preview deployment"],
    phrases: ["on next.js", "next.js setup", "nextjs setup", "auf next.js", "nextjs einrichten", "next.js einrichten", "on vercel", "auf vercel", "vercel einrichten"],
    defaultTicketSubject: "Next.js or Vercel integration",
  },
  {
    id: "integration-kit-deploy",
    category: "integration",
    title: "Deploying the 10-file Headless Transformation Kit ZIP",
    shortQuestion: "How do I integrate the 10-file Headless Kit ZIP into my site?",
    shortQuestionDe: "Wie baue ich das 10-Dateien-Kit in meine Website ein?",
    summary:
      "Unlock the report for the page you scanned and download its ten-file ZIP. Give it to the person who deploys your site, along with the report URL and the name of the offer you want assistants to read.",
    steps: [
      "Open AI_IDE_FIX_PROMPT.md in the ZIP for the detected stack, findings and deployment paths. Check the files against MANIFEST.sha256.",
      "On a preview site, have your web partner check the generated business information, review discovery files and merge any changes with existing structured data and crawler rules.",
      "After release, open the published URLs and run a fresh scan of the original page. Compare the finding you set out to fix.",
    ],
    snippet: {
      title: "Verify ZIP integrity & inspect included files",
      language: "bash",
      code: "unzip parsory-headless-kit-*.zip -d ./parsory-kit\ncd ./parsory-kit && sha256sum -c MANIFEST.sha256\n# Then hand AI_IDE_FIX_PROMPT.md to Cursor / Claude Code / Antigravity",
    },
    actions: [
      { label: "Read Full Integration Docs (/api-docs)", href: "/api-docs", emphasis: "primary" },
      { label: "Connect Hosted MCP Instead", href: "/support?topic=integration-hosted-mcp", emphasis: "secondary" },
    ],
    relatedIds: [
      "integration-managed-storefront",
      "integration-wordpress",
      "integration-nextjs",
      "integration-hosted-mcp",
    ],
    keywords: [
      "zip",
      "kit",
      "headless kit",
      "deploy",
      "integrate",
      "integration",
      "einbauen",
      "integrieren",
      "install",
      "installieren",
      "llms.txt",
      "llms-full.txt",
      "manifest",
      "sha256",
      "next.js",
      "nextjs",
      "vercel",
      "shopify",
      "wordpress",
      "webflow",
      "middleware",
      "cursor",
      "claude code",
      "prompt",
      "schema-org",
      "jsonld",
    ],
    phrases: [
      "how to deploy",
      "how do i integrate",
      "wie baue ich ein",
      "wie integriere ich",
      "deploy headless kit",
      "integrate headless kit",
      "headless kit zip",
      "kit zip",
      "zip file",
      "ai_ide_fix_prompt",
      "well-known",
    ],
    defaultTicketSubject: "Help integrating the Headless Transformation Kit",
  },
  {
    id: "integration-hosted-mcp",
    category: "integration",
    title: "Connect a read-only agent endpoint for your domain",
    shortQuestion: "How do I connect Parsory's Hosted MCP server to Claude, Cursor, or ChatGPT?",
    shortQuestionDe: "Wie verbinde ich Hosted MCP mit Claude, Cursor oder ChatGPT?",
    summary:
      "On Pro, Parsory hosts a read-only MCP endpoint for a monitored domain using its latest completed public scan. A compatible agent can retrieve the overview, pricing signals and sections or search the extracted content.",
    steps: [
      "Add the domain to your Pro dashboard and run a public scan. The hosted endpoint uses the latest completed public result.",
      "Open https://parsory.com/api/surface/<domain>/mcp in a browser to see its endpoint URL and supported tools. Enter the URL in a client that supports remote HTTP MCP and try get_overview.",
      "To operate your own Parsory account through an agent, use the separate Pro Remote MCP endpoint at /api/mcp with a Pro API key. Keep that key in your client’s credential settings.",
    ],
    snippet: {
      title: "Test a Live Hosted Domain MCP Server (JSON-RPC 2.0)",
      language: "bash",
      code: 'curl -s -X POST https://parsory.com/api/surface/parsory.com/mcp \\\n  -H "Content-Type: application/json" \\\n  -d \'{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}\'',
    },
    actions: [
      { label: "See the hosted example", href: "/api-docs#hosted-surfaces", emphasis: "primary" },
      { label: "Manage Monitored Domains", href: "/dashboard", emphasis: "secondary" },
    ],
    relatedIds: ["integration-ci-api", "integration-kit-deploy", "billing-plans-compare"],
    keywords: [
      "mcp",
      "hosted mcp",
      "surface",
      "claude",
      "cursor",
      "chatgpt",
      "agent",
      "json-rpc",
      "tools/list",
      "tools/call",
      "server-card",
      "streamable",
      "remote mcp",
      "get_overview",
      "get_pricing",
    ],
    phrases: [
      "connect mcp",
      "hosted mcp",
      "mcp server",
      "mcp einbinden",
      "claude desktop",
      "remote mcp",
      "api/surface",
    ],
    defaultTicketSubject: "Hosted MCP or Pro Remote MCP setup question",
  },
  {
    id: "integration-ci-api",
    category: "integration",
    title: "Using CI/CD API keys (prs_live_...) & POST /api/v1/scan",
    shortQuestion: "How do I automate scans in CI/CD with an API key?",
    shortQuestionDe: "Wie automatisiere ich Scans in CI/CD per API-Key?",
    summary:
      "Pro Continuous includes programmatic API keys (Authorization: Bearer prs_live_...) to trigger scans, poll results, and fail CI builds if Agent Readability drops below your threshold.",
    steps: [
      "Open /dashboard → API Keys → Generate Key. Copy the prs_live_... token immediately (only its SHA-256 hash is stored server-side; you can revoke and rotate keys anytime).",
      "Store the token as a repository secret (e.g. PARSORY_API_KEY) in GitHub Actions or GitLab CI.",
      "Send POST https://parsory.com/api/v1/scan with Authorization: Bearer $PARSORY_API_KEY and JSON body {\"url\":\"https://yourdomain.com\"}.",
    ],
    snippet: {
      title: "Queue a programmatic CI/CD scan via curl",
      language: "bash",
      code: 'curl -s -X POST https://parsory.com/api/v1/scan \\\n  -H "Authorization: Bearer prs_live_your_key" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"url":"https://yourdomain.com"}\'',
    },
    actions: [
      { label: "View Full API Reference (/api-docs)", href: "/api-docs", emphasis: "primary" },
      { label: "Manage API Keys in Dashboard", href: "/dashboard", emphasis: "secondary" },
    ],
    relatedIds: ["integration-hosted-mcp", "integration-kit-deploy"],
    keywords: [
      "api",
      "api key",
      "apikey",
      "bearer",
      "prs_live",
      "ci",
      "cd",
      "ci/cd",
      "github actions",
      "gitlab",
      "v1/scan",
      "openapi",
      "swagger",
      "token",
      "webhook",
      "rate limit",
    ],
    phrases: [
      "api key",
      "github actions",
      "ci/cd",
      "prs_live",
      "api/v1/scan",
      "openapi",
    ],
    defaultTicketSubject: "CI/CD API key or endpoint question",
  },

  /* --------------------------- AGENCY & PRIVACY -------------------------- */
  {
    id: "agency-custom-b2b",
    category: "agency",
    title: "Agency & Custom B2B plans (more than 5 monitored domains)",
    shortQuestion: "I need to monitor more than 5 domains or manage client sites — do you offer custom plans?",
    shortQuestionDe: "Mehr als 5 Domains oder Kundenprojekte – gibt es B2B-Pläne?",
    summary:
      "Pro Continuous covers up to five monitored domains for 18.95 € per month. If you have a larger portfolio, share the number of domains and how your team wants to manage them through the support form.",
    steps: [
      "Select the agency category and include the approximate domain count.",
      "Describe which sites need hosted endpoints, monitoring or a shared development workflow. The team can review your requirements and confirm available options.",
    ],
    actions: [
      { label: "Review Standard Plans (/pricing)", href: "/pricing", emphasis: "secondary" },
    ],
    relatedIds: ["billing-plans-compare", "integration-hosted-mcp"],
    keywords: [
      "agency",
      "agentur",
      "b2b",
      "enterprise",
      "custom",
      "more than 5",
      "mehr als 5",
      "10 domains",
      "20 domains",
      "50 domains",
      "portfolio",
      "clients",
      "kunden",
      "sla",
      "white label",
      "whitelabel",
      "reseller",
      "team",
    ],
    phrases: [
      "more than 5 domains",
      "mehr als 5 domains",
      "agency plan",
      "custom b2b",
      "enterprise plan",
      "client domains",
    ],
    defaultTicketSubject: "Custom B2B / Agency inquiry (> 5 domains)",
  },
  {
    id: "privacy-gdpr-request",
    category: "privacy",
    title: "Privacy, account deletion and data requests",
    shortQuestion: "How do I delete my account or submit a GDPR / DSGVO request?",
    shortQuestionDe: "Wie lösche ich mein Konto oder stelle eine DSGVO-Anfrage?",
    summary:
      "You can request a copy of your account data, ask about a scan, or request deletion through the privacy support form. The privacy notice explains what Parsory processes and how to contact the operator.",
    steps: [
      "Read the privacy notice for the information relevant to your request.",
      "Send a privacy ticket using the email address linked to your account. Include the affected report URL if the request concerns a scan.",
      "Use the separate cancellation page if you also want to stop a Pro renewal.",
    ],
    actions: [
      { label: "Read Privacy Policy (/datenschutz)", href: "/datenschutz", emphasis: "primary" },
      { label: "Legal Notice / Impressum", href: "/impressum", emphasis: "secondary" },
    ],
    relatedIds: ["cancel-subscription", "auth-otp-missing"],
    keywords: [
      "gdpr",
      "dsgvo",
      "privacy",
      "datenschutz",
      "delete",
      "deletion",
      "loeschen",
      "loeschung",
      "konto loeschen",
      "account deletion",
      "art 15",
      "art 17",
      "auskunft",
      "data export",
      "cookies",
      "tdddg",
      "subprocessor",
      "auftragsverarbeiter",
      "avv",
      "dpa",
      "security",
      "vulnerability",
      "sicherheitsluecke",
    ],
    phrases: [
      "delete my account",
      "konto loeschen",
      "daten loeschen",
      "gdpr request",
      "dsgvo auskunft",
      "privacy policy",
      "data processing agreement",
    ],
    defaultTicketSubject: "GDPR / Privacy or account deletion request",
  },
] as const;

export const SUPPORT_QUICK_STARTERS: readonly string[] = [
  "billing-invoices-vat",
  "cancel-subscription",
  "auth-otp-missing",
  "scanner-failed-tls-waf",
  "integration-kit-deploy",
  "integration-hosted-mcp",
  "agency-custom-b2b",
  "privacy-gdpr-request",
] as const;

export function getSupportTopicById(id: string | null | undefined): SupportTopic | null {
  if (!id) return null;
  return SUPPORT_TOPICS.find((t) => t.id === id) ?? null;
}

export function localizeSupportTopic(topic: SupportTopic, locale: "en" | "de"): SupportTopic {
  const original = getSupportTopicById(topic.id) ?? topic;
  const german = GERMAN_ANSWERS[original.id];
  if (locale === "en" || !german) return original;
  const question = original.shortQuestionDe ?? original.shortQuestion;
  return {
    ...original,
    title: german.title,
    defaultTicketSubject: german.title,
    shortQuestion: question,
    summary: german.summary,
    steps: german.steps,
    note: german.note,
    snippet: original.snippet && { ...original.snippet, title: german.snippetTitle ?? original.snippet.title },
    actions: original.actions.map((action) => ({
      ...action,
      label: action.href === "/" && original.id === "auth-otp-missing"
        ? "Zur Anmeldung"
        : GERMAN_ACTION_LABELS[action.href] ?? action.label,
    })),
  };
}

export function getTopicsByCategory(
  category: SupportTicketCategory,
): SupportTopic[] {
  return SUPPORT_TOPICS.filter((t) => t.category === category);
}

/**
 * Normalizes English & German queries (umlaut folding, diacritic stripping, lowercase).
 */
export function normalizeSupportText(input: string): string {
  return input
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9./\-_€\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface SupportMatchResult {
  query: string;
  confidence: "high" | "medium" | "low";
  bestMatch: SupportTopic | null;
  alternatives: SupportTopic[];
  suggestedCategory: SupportTicketCategory;
}

/**
 * Lightweight bounded Levenshtein distance for typo-tolerant matching
 * (returns `maxDist + 1` early if exceeded).
 */
export function boundedEditDistance(a: string, b: string, maxDist: number): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const val = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost);
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    const swap = prev;
    prev = curr;
    curr = swap;
  }

  return prev[n]!;
}

const QUERY_FILLER = new Set((
  "i am a an the my your our their site website parsory me we you it this that is are be have " +
  "has do does did can could would will should how what where when why who with in into on for " +
  "of or and to at after before please still which about as by from tell show help need " +
  "ich wir du sie mein meine meinen meiner unsere eure mir mich sich ein eine einen einem einer " +
  "der die das den dem des was wie wo wann warum wer kann koennen soll muss ist sind hat habe " +
  "wird werden bei zum zur in im fuer mit auf als und oder auch es man noch zu von bitte welche " +
  "welcher welchen ob genau eigentlich etwas mehr"
).split(" "));

// Normalize once. The support page also uses this index while a visitor types.
const searchIndex = SUPPORT_TOPICS.map((topic) => {
  const keywords = [...new Set(topic.keywords.map(normalizeSupportText))];
  const phrases = [...new Set(topic.phrases.map(normalizeSupportText))];
  const questions = [topic.title, topic.shortQuestion, topic.shortQuestionDe ?? ""].map(normalizeSupportText);
  const titleTokens = new Set(questions.join(" ").split(" "));
  const vocabulary = new Set([...keywords, ...phrases, ...questions].join(" ").split(" "));
  return { topic, keywords, phrases, questions, titleTokens, vocabulary };
});

/** Match documented topics only when the query's subject is identifiable. */
export function matchSupportQuery(rawQuery: string): SupportMatchResult {
  const normalized = normalizeSupportText(rawQuery);
  if (!normalized) {
    return {
      query: rawQuery,
      confidence: "low",
      bestMatch: null,
      alternatives: [],
      suggestedCategory: "other",
    };
  }

  const tokens = [...new Set(normalized.split(" ").filter((token) => token.length >= 2))];
  const subject = tokens.filter((token) => !QUERY_FILLER.has(token));
  const padded = ` ${normalized} `;
  // For a feature/compatibility question the named feature itself needs a
  // match. A known plan name alone cannot establish that it includes it.
  const requestedFeature = /\b(?:include[sd]?|support[s]?|compatible with|enthalten die|unterstuetzt|kompatibel mit)\s+(.+)$/.exec(normalized)?.[1];
  const featureWords = requestedFeature?.split(" ").filter((word) => word.length > 1 && !QUERY_FILLER.has(word));

  const scored: Array<{ topic: SupportTopic; score: number; supported: boolean }> = [];

  for (const { topic, keywords, phrases, questions, titleTokens, vocabulary } of searchIndex) {
    let score = 0;
    const evidenced = new Set(subject.filter((token) => vocabulary.has(token)));
    const exactQuestion = questions.includes(normalized);
    const exactPhrase = phrases.includes(normalized);

    for (const phrase of phrases) {
      if (padded.includes(` ${phrase} `)) {
        score += 12;
      }
    }

    for (const kNorm of keywords) {
      if (kNorm.includes(" ")) {
        if (padded.includes(` ${kNorm} `)) {
          score += 8;
        }
        continue;
      }

      if (tokens.includes(kNorm)) {
        score += 5;
      } else if (kNorm.length >= 5) {
        const maxDist = kNorm.length >= 8 ? 2 : 1;
        const fuzzy = subject.find((tok) => tok.length >= 5 && boundedEditDistance(tok, kNorm, maxDist) <= maxDist);
        if (fuzzy) {
          evidenced.add(fuzzy);
          score += 4;
        }
      }
    }

    for (const token of subject) {
      if (titleTokens.has(token)) score += 1;
    }

    if (exactQuestion || score > 0) {
      // An incidental "Pro" or "Shopify" in a question about an unknown
      // feature is a search suggestion, not grounds for a product answer.
      const featureCovered = featureWords?.every((word) => evidenced.has(word)) ?? true;
      const enoughEvidence = evidenced.size === subject.length || (evidenced.size >= 2 && evidenced.size * 3 >= subject.length);
      const supported = exactQuestion || exactPhrase || (featureCovered && evidenced.size > 0 && enoughEvidence);
      scored.push({ topic, score: exactQuestion ? score + 1000 : score, supported });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  const top = scored[0];
  if (!top || top.score < 3) {
    return {
      query: rawQuery,
      confidence: "low",
      bestMatch: null,
      alternatives: [],
      suggestedCategory: "other",
    };
  }

  const confidence: "high" | "medium" | "low" =
    !top.supported ? "low" : top.score >= 8 ? "high" : top.score >= 4 ? "medium" : "low";

  const alternatives = scored
    .slice(1, 4)
    .filter((entry) => entry.score >= Math.max(3, top.score * 0.35))
    .map((entry) => entry.topic);

  return {
    query: rawQuery,
    confidence,
    bestMatch: top.topic,
    alternatives,
    suggestedCategory: top.topic.category,
  };
}
