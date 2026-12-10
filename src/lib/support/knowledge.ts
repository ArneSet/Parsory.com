import type { SupportTicketCategory } from "@/db/schema";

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
    title: "What is Parsory? The Headless Surface Compiler & Hosted MCP Layer",
    shortQuestion: "What exactly does Parsory do?",
    shortQuestionDe: "Was macht Parsory genau?",
    summary:
      "Parsory is the effortless bridge between your existing website and the AI agents shaping customer discovery in 2026–2027 (ChatGPT, Claude, Copilot, Perplexity, voice assistants, and smart glasses). We translate your live site into a clean, callable MCP server and Headless Agent Surface — without rebuilding your website or switching hosts.",
    steps: [
      "Perceive (Free 0 € Dual-Fetch Check): Shows in 30 seconds what AI agents actually see on your website vs. what stays invisible to them (hydration gaps, blocked crawlers, missing structured offers).",
      "Compile (10-File Headless Kit — 8.99 € one-time · 3 unlocks): Generates ready-to-use, SHA-256 verified files (llms.txt, Schema.org JSON-LD, MCP Server Card, robots patch, middleware, and step-by-step AI_IDE_FIX_PROMPT.md) you can install yourself or simply email to your webmaster.",
      "Serve & Monitor (Pro Continuous — 18.95 € / mo · up to 5 domains): Parsory automatically hosts your live callable MCP Server (/api/surface/<domain>/mcp), keeps your AI manifests synced, and checks weekly for drift so you stay visible while focusing on your business.",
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
      "erzaehl mir von parsory",
      "all features",
      "alle funktionen",
    ],
    defaultTicketSubject: "General question about Parsory",
  },
  {
    id: "sales-sme-trades-non-technical",
    category: "other",
    title: "Built for trades, local businesses & non-technical owners — stay visible to AI agents",
    shortQuestion: "I'm not a developer (trades, electrical, solar, SMB) — how does Parsory help me?",
    shortQuestionDe: "Kein Entwickler (Handwerk, Elektro, Solar, KMU) — wie hilft Parsory mir?",
    summary:
      "You're in good hands — you don't need to code, learn AI protocols, or rebuild your website. As more customers heading into 2027 ask ChatGPT, Claude, Copilot, and voice assistants to recommend reliable local businesses, Parsory turns your existing website into clear machine-readable signals so AI agents can find and understand your business instead of skipping to competitors.",
    steps: [
      "Stay visible as search shifts to AI agents (2026–2027): When homeowners or companies ask an AI assistant for an electrician, solar installer, technician, or craft business nearby, agents rely on structured machine signals. Parsory closes the technical blind spots that otherwise make good businesses invisible.",
      "Hands-off ongoing layer — Pro Continuous (18.95 € / month · up to 5 domains): Add your domain once and Parsory automatically hosts your live AI agent surface (/api/surface/<domain>/mcp), keeps llms.txt and Server Card synced, and monitors weekly for changes — zero website rebuild, cancel monthly anytime.",
      "2-minute webmaster handoff — Headless Kit Pass (8.99 € one-time · 3 unlocks): Prefer a one-time setup on your own host? Download the complete 10-file Headless Kit ZIP and forward it straight to your webmaster, agency, or IT partner — AI_IDE_FIX_PROMPT.md includes exact step-by-step instructions so nothing breaks.",
      "See your starting point free (0 € · 30 seconds): Enter your website on the homepage right now to see what AI agents currently understand — and what they miss — about your business.",
    ],
    note: "Honest engineering, zero hype: Parsory builds the verified technical foundation so AI assistants can accurately read your services, pricing, and contact paths. Third-party AI systems control their own recommendations, so we never promise guaranteed rankings or revenue — just rock-solid technical visibility.",
    actions: [
      { label: "Check Your Website Free (0 €)", href: "/", emphasis: "primary" },
      { label: "Compare Pass (8.99 €) & Pro (18.95 €)", href: "/pricing", emphasis: "secondary" },
    ],
    relatedIds: ["sales-second-door-no-rebuild", "integration-kit-deploy", "billing-plans-compare"],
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
      "Every Parsory score is 100% deterministic and reproducible across 3 pillars (Perception, Structure, Operability) totaling 100 points — zero black-box AI guessing.",
    steps: [
      "Perception (36 pts): SSR Content Availability Raw vs. Chromium (14 pts), AI Crawler Policy for GPTBot/OAI-SearchBot/ClaudeBot/PerplexityBot/Google-Extended (12 pts), and HTTP/WAF Access & TTFB (10 pts).",
      "Structure (46 pts): Schema.org JSON-LD @graph & Offer verification (12 pts), Core Metadata Integrity (10 pts), Semantic Landmarks vs. Div Density (10 pts), Heading Hierarchy H1–H3 (7 pts), and Readable Signal & Token Efficiency (7 pts).",
      "Operability (18 base pts, scaled 0–100 with protocol & action coverage): /llms.txt & /llms-full.txt manifests (12 pts) and Open Agent-Web Protocols — sitemap.xml, MCP Server Card, RFC 9727 API Catalog, OpenAPI, Accept: text/markdown, RFC 8288 Link & WebMCP (6 pts), plus callable capability and protocol bonuses.",
      "Score tiers: 85–100 Agent-Ready · 65–84 Good · 45–64 Needs Signals · 0–44 Agent-Blind.",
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
      "Executable Starters: mcp-server-starter.ts (injection-safe read-only TypeScript MCP server) and markdown-middleware.ts (stack-aware Accept: text/markdown + RFC 8288 Link headers).",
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
    title: "Supported frameworks, CMS platforms & hosting providers",
    shortQuestion: "Does Parsory work with Shopify, WordPress, Next.js, Webflow, or custom stacks?",
    shortQuestionDe: "Läuft Parsory mit Shopify, WordPress, Next.js oder Webflow?",
    summary:
      "Yes — Parsory is 100% host-agnostic and framework-agnostic. Whether your site runs on Next.js/Vercel, Shopify, WordPress, WooCommerce, Webflow, Astro, Vite/React, Framer, AWS, Hetzner, or bare-metal Nginx, Parsory works with zero vendor lock-in.",
    steps: [
      "Automatic Stack Fingerprinting: Parsory detects your framework and tailors AI_IDE_FIX_PROMPT.md and middleware snippets to your stack.",
      "Full Code Stacks (Next.js, Astro, Remix, Nuxt, Vite, FastAPI, Rails, Laravel): Deploy static manifests in /public and wire the TypeScript middleware/MCP starter, or proxy to Parsory's Hosted Surface.",
      "Managed CMS / Storefronts (Shopify, WordPress, WooCommerce, Webflow, Framer): Activate Pro Continuous (18.95 €/mo) for an instant Hosted Live MCP Server (/api/surface/<domain>/mcp) with zero theme rewrite, and paste your JSON-LD & robots/llms patches where supported.",
    ],
    actions: [
      { label: "Test Your Site Free (0 €)", href: "/", emphasis: "primary" },
      { label: "Read Proxy & Rewrite Examples", href: "/api-docs", emphasis: "secondary" },
    ],
    relatedIds: ["sales-second-door-no-rebuild", "integration-kit-deploy", "integration-hosted-mcp"],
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
    ],
    defaultTicketSubject: "Stack or CMS compatibility question",
  },
  {
    id: "product-security-privacy",
    category: "privacy",
    title: "Security architecture, SSRF shield & Berlin/EU privacy standards",
    shortQuestion: "Is Parsory GDPR-compliant, secure, and built in Germany?",
    shortQuestionDe: "Ist Parsory DSGVO-konform und sicher?",
    summary:
      "Yes. Parsory is engineered and operated in Berlin, Germany (An Orchspire Product) with strict German/EU late-2026 compliance (DSGVO, § 25 TDDDG, § 5 DDG, § 19 UStG, § 312k BGB), zero third-party ad trackers, and hardened scanner isolation.",
    steps: [
      "Hardened Scanner Isolation: Every scan runs inside a non-root sandboxed Playwright container protected by our strict SSRF shield (ports 80/443 only, IP-pinned DNS, redirect re-validation, full private/loopback/cloud-metadata IPv4+IPv6 blocking).",
      "Zero Third-Party Tracking: Zero analytics pixels, zero Google Fonts CDN calls (100% locally self-hosted fonts), and only two strictly necessary HttpOnly first-party cookies (§ 25 Abs. 2 Nr. 2 TDDDG).",
      "Trusted EU/Enterprise Sub-Processors: Payments & GoBD invoicing via Stripe; passwordless 6-digit OTP & ticket emails via Resend (DKIM/SPF signed, SCC/DPF safeguards).",
    ],
    actions: [
      { label: "Read Privacy Policy (/datenschutz)", href: "/datenschutz", emphasis: "primary" },
      { label: "View Legal Notice (/impressum)", href: "/impressum", emphasis: "secondary" },
    ],
    relatedIds: ["privacy-gdpr-request", "scanner-failed-tls-waf"],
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
    ],
    phrases: [
      "is parsory safe",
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
      "Yes! Every completed public scan automatically powers a live, dynamic SVG readiness badge (/api/badge/<domain>) and shareable report permalink (/domain/<domain>) you can embed in GitHub READMEs, docs, or investor updates.",
    steps: [
      "Run a public scan of your domain on parsory.com so your latest verified score is recorded.",
      "Embed the Markdown snippet below in your GitHub README or documentation — the SVG updates automatically whenever your domain is re-scanned.",
      "Combine with Pro Continuous weekly drift checks so your badge always reflects your live production readiness.",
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
    title: "Parsory Product Roadmap (2026–2028)",
    shortQuestion: "What's coming next on the Parsory roadmap?",
    shortQuestionDe: "Was kommt als Nächstes auf der Roadmap?",
    summary:
      "Parsory is live today in v1.0 as the Headless Surface Compiler & Hosted MCP Layer — and evolves across a clear multi-stage roadmap toward full transactional and ambient agent infrastructure.",
    steps: [
      "v1.0 (Live Now): Dual-Fetch Perception Engine, 10-File Host-Agnostic Headless Kits (8.99 € Pass), Instant Hosted Live Domain MCP Surfaces & Weekly Drift Governance (18.95 €/mo Pro), CI/CD API, and Pro Remote MCP.",
      "Next (v1.1–v1.2): One-command CLI & automated PR deployment, custom-domain edge sync, deeper multi-page crawling, and agent citation & telemetry visibility.",
      "Long-Term Horizon (v2.0–v3.0): Authenticated transactional agent surfaces, commerce protocol bridges, and ambient Generative-UI readiness.",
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

  /* ---------------------- PRE-SALES / CONVERSION ------------------------- */
  {
    id: "sales-second-door-no-rebuild",
    category: "other",
    title: "Zero-disruption “Second Door” — no site rebuild or DNS migration",
    shortQuestion: "Do I have to rebuild my website or change my host?",
    shortQuestionDe: "Muss ich meine Website umbauen oder den Hoster wechseln?",
    summary:
      "Never. Parsory leaves your existing human storefront untouched on any host (Vercel, Next.js, Shopify, WordPress, Webflow, AWS, or self-hosted) and adds the invisible Headless & MCP Agent Layer right beside it.",
    steps: [
      "Run a free 0 € dual-fetch scan on your live URL to see exactly what AI agents currently miss (SSR gap, crawler blocks, missing manifests).",
      "Choose your zero-disruption path: drop the host-agnostic 10-file Headless Transformation Kit into your repo (8.99 € one-time for 3 unlocks), or activate Instant Hosted MCP Surfaces (/api/surface/<domain>/mcp) on Pro Continuous (18.95 € / month for up to 5 domains).",
      "Your human UI, SEO layout, and hosting provider remain 100% unchanged — you open a second door for AI agents without closing the first.",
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
      "Free header checkers only inspect a few static HTTP flags, and CDN-locked edge tools tie you to one proxy at ~$25/month per single domain. Parsory compiles any website on any host into a callable MCP server and portable Headless Surface.",
    steps: [
      "Dual-Fetch Chromium vs. Raw HTTP perception: proves real JavaScript hydration blind spots that raw HTTP header checkers never see.",
      "Host-agnostic 10-file Headless Transformation Kit (8.99 € one-time · 3 unlocks): portable, SHA-256 verified artifacts plus AI_IDE_FIX_PROMPT.md for Cursor, Claude Code, and Copilot — zero CDN lock-in.",
      "Instant Hosted Live MCP Server (/api/surface/<domain>/mcp) + weekly drift monitoring for up to 5 domains on any host for 18.95 € / month total (with Pro Remote MCP & CI/CD API included).",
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
    title: "Go from Agent-Blind to Agent-Operable in minutes",
    shortQuestion: "How fast can I turn my site into an Agent-Ready service?",
    shortQuestionDe: "Wie schnell wird meine Website agent-ready?",
    summary:
      "Most teams go from first scan to a live Hosted MCP surface or deployed 10-file Headless Kit in under 10 minutes — without touching their existing design.",
    steps: [
      "30 seconds (0 €): Scan your public URL on the homepage to inspect your deterministic 0–100 score, SSR gap, AI crawler matrix, and first top-blocker fix.",
      "1 click on Pro Continuous (18.95 € / mo): Monitor your domain to immediately expose a live Streamable HTTP MCP Server (/api/surface/<domain>/mcp) and auto-synced llms.txt & Server Card.",
      "5 minutes with the Headless Kit Pass (8.99 € one-time): Download the 10-file ZIP and hand AI_IDE_FIX_PROMPT.md to Cursor, Claude Code, or Antigravity to wire every artifact cleanly into your stack.",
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
      "Every paid purchase (Headless Kit Pass 8.99 € or Pro Continuous 18.95 € / month) automatically receives a sequential Stripe PDF receipt and GoBD-compliant invoice directly via your Stripe Billing Portal.",
    steps: [
      "Sign in via your 6-digit email OTP and open your Dashboard (/dashboard).",
      "Click “Manage Billing” to launch the self-serve Stripe Billing Portal — download any invoice PDF or update your billing address and payment method immediately.",
      "Tax note: Parsory operates under German Small Business Regulation (§ 19 UStG). All prices (8.99 € one-time / 18.95 € per month) are final prices with 0% VAT charged — no VAT is itemized on invoices.",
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
      "Stripe webhooks normally credit your 3 Headless Kit Pass unlocks or activate Pro Continuous within 2–5 seconds after checkout.",
    steps: [
      "Wait 10 seconds and hard-refresh your Dashboard (/dashboard) so your fresh session and credit balance load from PostgreSQL.",
      "Verify that you are signed in to Parsory with the exact same email address that received your Stripe payment receipt.",
      "Remember that Free scans stay locked until you click “Unlock Full Report & Kit” (uses 1 of your 3 unlocks on Pass, or unlimited on monitored Pro domains).",
      "If your payment succeeded more than 2 minutes ago and your balance still shows 0, open a priority Billing ticket below with your email and Stripe receipt timestamp — we reconcile it directly against Stripe.",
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
      "Parsory uses transparent Euro pricing without CDN lock-in: test any public URL for 0 €, unlock 3 complete transformation kits one-time for 8.99 €, or host live MCP surfaces & monitor up to 5 domains on Pro for 18.95 € / month.",
    steps: [
      "Free Tier (0 €): Unlimited public dual-fetch scans (within fair rate limits), full 3-pillar scores, SSR gap, AI crawler matrix, Generative-UI blind-spot preview, 1 complete top-blocker fix, and a 5-line llms.txt teaser.",
      "Headless Kit Pass (8.99 € one-time): Credits 3 permanent full report unlocks (2.99 € / domain) including the complete 10-file host-agnostic Headless Transformation Kit ZIP. No subscription, no renewal, unlocks never expire.",
      "Pro Continuous (18.95 € / month): Up to 5 continuously monitored domains on any host (weekly drift checks), Live Hosted Domain MCP Server (/api/surface/<domain>/mcp), auto-synced hosted artifacts, unlimited unlocks on your projects, CI/CD API keys, and Pro Remote MCP (POST /api/mcp). Cancellable monthly.",
    ],
    actions: [
      { label: "Compare Plans on /pricing", href: "/pricing", emphasis: "primary" },
      { label: "Explore API & MCP Docs", href: "/api-docs", emphasis: "secondary" },
    ],
    relatedIds: ["agency-custom-b2b", "billing-invoices-vat", "integration-hosted-mcp"],
    keywords: [
      "price",
      "pricing",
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
      "You can cancel Pro Continuous at any time with two zero-friction self-serve options — either inside Stripe Billing Portal or without logging in via our statutory German § 312k BGB 2-step cancellation page.",
    steps: [
      "Option A (No login required — § 312k BGB): Open /kuendigen (or /cancel-subscription), enter your account email, select ordinary termination, and confirm. Renewal stops immediately at period end and Resend dispatches a timestamped confirmation email (§ 312k Abs. 4 BGB).",
      "Option B (Signed in): Open /dashboard → “Manage Billing” → Stripe Billing Portal → “Cancel plan”.",
      "Your Pro Continuous access, Hosted MCP surfaces, and API keys remain active through the end of your already-paid monthly period — no hidden retention screens or support hoops.",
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
      "EU consumers have a statutory 14-day right of withdrawal (§§ 312g, 355 BGB), subject to the statutory digital-content exception (§ 356 Abs. 4/5 BGB) when immediate execution was explicitly confirmed at checkout.",
    steps: [
      "Read the complete bilingual statutory notice and withdrawal form on /widerruf (/withdrawal).",
      "For digital services/kits where you explicitly consented at checkout to immediate unlocking and acknowledged expiry of the withdrawal right upon full execution (§ 356 Abs. 4/5 BGB), withdrawal expires once fulfilled.",
      "If you experienced a genuine technical defect, duplicate charge, or unfulfilled order (§§ 327–327u BGB), submit a priority ticket below with your email and purchase date — we review and resolve billing anomalies promptly.",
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
      "Parsory uses passwordless 6-digit verification codes dispatched via Resend from noreply@parsory.com (valid for 10 minutes, max 5 attempts).",
    steps: [
      "Wait 45–60 seconds and check your Spam, Junk, Promotions, or Microsoft 365 Quarantine folder for emails from noreply@parsory.com.",
      "Double-check the spelling of your email address — there is no separate registration step; entering your email creates or signs in to your account automatically.",
      "Avoid clicking “Send code” repeatedly in rapid succession: each new code supersedes earlier codes and strict anti-abuse rate limits apply per email and IP.",
      "If your corporate mail server blocks transactional mail, allowlist noreply@parsory.com (DKIM-signed on parsory.com / send.parsory.com) or sign in with an alternate work email.",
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
      "You never need an account to run your first scan. Parsory stores a strictly necessary first-party cookie (parsory_anon_token, 30 days) and automatically links all anonymous scans to your account when you verify your 6-digit OTP in the same browser.",
    steps: [
      "Sign in from the same browser (non-incognito) where you ran the anonymous scan — all linked reports appear immediately in /dashboard.",
      "If you switched browsers, devices, or used an incognito window, simply open the report permalink (/scan/<id>) or re-run the scan while signed in.",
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
      "Parsory runs a dual-fetch pipeline (Raw HTTP + sandboxed Chromium on ports 80/443) with strict SSRF protection. Almost all failed scans trace to one of four concrete origin conditions.",
    steps: [
      "TLS / SSL error (EPROTO, SSL alert 80, CERT_HAS_EXPIRED): The origin does not serve a valid public TLS certificate chain (for example, a parked domain, missing intermediate cert, or Cloudflare DNS still propagating). Verify with curl -I https://yourdomain.com.",
      "HTTP 403 / WAF / Bot Challenge: Cloudflare Bot Fight Mode, AWS WAF, or Akamai blocked headless requests. Allow standard public GET requests for ParsoryBot or disable managed JS challenges on public marketing pages.",
      "HTTP 400 SSRF / Private IP Blocked: Parsory intentionally blocks localhost, 127.0.0.1, RFC 1918 LAN IPs, and Tailscale CGNAT (100.64.0.0/10). The target URL must resolve to a public internet IP.",
      "Timeout (> 15s) or 5xx: Target TTFB exceeded 15 seconds or returned a server error. Verify your origin responds quickly and check /status.",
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
      "Human browsers execute megabytes of client JavaScript — many AI retrieval crawlers (ChatGPT Search, Claude, Perplexity) inspect raw HTTP HTML first. Parsory compares Raw HTTP against Hydrated Chromium to expose exactly what agents miss.",
    steps: [
      "Check the SSR Content Availability card in your report: if raw HTML contains < 50% of rendered text, your site is shipping a client-only SPA shell to HTTP agents.",
      "You do NOT need to rebuild your human frontend (“The Second Door”): deploy your Parsory Headless Transformation Kit (/llms.txt, /.well-known/mcp/server-card.json, Schema.org JSON-LD, Accept: text/markdown middleware, AI crawler robots rules) beside your existing site.",
      "Every Parsory score (0–100 across Perception, Structure, and Operability) is 100% deterministic — expand the 10 check items in your report to see exact point breakdowns and evidence.",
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
      "Public anonymous scans are cached for up to 24 hours in Redis to prevent duplicate load on target sites. Signed-in accounts can trigger fresh scans cleanly from their workspace.",
    steps: [
      "First confirm your deployed files are publicly live with curl -I https://yourdomain.com/llms.txt and curl -I https://yourdomain.com/.well-known/mcp/server-card.json.",
      "Sign in and trigger a fresh scan from /dashboard (or add your domain to Pro Continuous monitoring for automatic weekly drift checks and instant Hosted MCP refresh).",
      "If Cloudflare or your own CDN caches old HTML/robots.txt responses, purge your CDN cache before re-scanning.",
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
    id: "integration-kit-deploy",
    category: "integration",
    title: "Deploying the 10-file Headless Transformation Kit ZIP",
    shortQuestion: "How do I integrate the 10-file Headless Kit ZIP into my site?",
    shortQuestionDe: "Wie baue ich das 10-Dateien-Kit in meine Website ein?",
    summary:
      "Every unlocked report generates a host-agnostic, SHA-256 verified 10-file Headless Transformation Kit that works on Next.js/Vercel, Shopify, WordPress, Webflow, Cloudflare, or self-hosted stacks without altering your human UI — whether you deploy it yourself or simply hand the ZIP to your webmaster.",
    steps: [
      "Not a developer? 2-minute webmaster handoff: Simply email the downloaded ZIP to your webmaster, agency, or IT partner. AI_IDE_FIX_PROMPT.md explains every file and target path clearly so they can deploy it in minutes without guesswork — or skip manual hosting with Pro Continuous's Hosted MCP Surface.",
      "Fastest developer path (AI IDE — 1 prompt): Unzip the kit and open AI_IDE_FIX_PROMPT.md in Cursor, Claude Code, Windsurf, Copilot, or Antigravity. Paste it directly — it contains your stack fingerprint, exact failing checks, and file target paths.",
      "Static / Public root files: Place llms.txt, llms-full.txt, well-known-mcp-server-card.json (as /.well-known/mcp/server-card.json), and well-known-api-catalog.json (as /.well-known/api-catalog) into your public/ static root.",
      "HTML & Robots: Merge schema-org.jsonld into your <head> as <script type=\"application/ld+json\"> and merge robots-ai-patch.txt into /robots.txt.",
      "Optional Middleware & MCP Starter: Wire markdown-middleware.ts (for Accept: text/markdown + RFC 8288 Link headers) and mcp-server-starter.ts, or let Parsory Pro host your live MCP surface automatically. Verify integrity anytime with sha256sum -c MANIFEST.sha256.",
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
    relatedIds: ["integration-hosted-mcp", "integration-ci-api", "scanner-rescan-cache"],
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
    title: "Connecting Parsory's Hosted Live MCP Server & Pro Remote MCP",
    shortQuestion: "How do I connect Parsory's Hosted MCP server to Claude, Cursor, or ChatGPT?",
    shortQuestionDe: "Wie verbinde ich Hosted MCP mit Claude, Cursor oder ChatGPT?",
    summary:
      "Pro Continuous automatically compiles every monitored domain into a live, callable Streamable HTTP MCP Server at /api/surface/<domain>/mcp (4 read-only tools: get_overview, get_pricing, list_sections, search_content) — plus gives your coding agent access to Parsory's Pro Remote MCP at POST /api/mcp.",
    steps: [
      "In /dashboard, add your domain to Monitoring (up to 5 domains on Pro Continuous). Its Hosted MCP surface goes live immediately after a completed public scan.",
      "Test your live Hosted MCP endpoint with the curl command below (you can also test our public showcase at https://parsory.com/api/surface/parsory.com/mcp anytime).",
      "For Pro Remote MCP (audit URLs & pull kits directly inside Cursor / Claude Desktop), create a prs_live_... API key in /dashboard and add the MCP JSON configuration from /api-docs.",
    ],
    snippet: {
      title: "Test a Live Hosted Domain MCP Server (JSON-RPC 2.0)",
      language: "bash",
      code: 'curl -s -X POST https://parsory.com/api/surface/parsory.com/mcp \\\n  -H "Content-Type: application/json" \\\n  -d \'{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}\'',
    },
    actions: [
      { label: "Open MCP & API Documentation", href: "/api-docs", emphasis: "primary" },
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
      "Pro Continuous covers up to 5 monitored domains on any host for 18.95 € / month. For agencies, multi-brand operators, and enterprises managing larger portfolios, we provide tailored B2B plans on request.",
    steps: [
      "Open the support ticket form below with category “Agency & Custom B2B (> 5 Domains)”.",
      "Include your approximate domain count, preferred stack(s), and whether you need multi-domain Hosted MCP surfaces or CI/CD seat volume.",
      "We reply directly within 1 business day with a transparent, custom B2B proposal.",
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
    title: "GDPR / DSGVO rights, account deletion & zero-tracking policy",
    shortQuestion: "How do I delete my account or submit a GDPR / DSGVO request?",
    shortQuestionDe: "Wie lösche ich mein Konto oder stelle eine DSGVO-Anfrage?",
    summary:
      "Parsory runs with zero third-party ad trackers, zero external font CDNs, and only two strictly necessary first-party cookies (§ 25 Abs. 2 Nr. 2 TDDDG). You can exercise all Art. 15–21 GDPR rights directly.",
    steps: [
      "Review our full bilingual Privacy Policy (/datenschutz / /privacy), including sub-processors (Resend for transactional mail, Stripe for billing) and retention periods (§ 147 AO / § 257 HGB for statutory invoices).",
      "If you have an active Pro subscription, cancel it first at /kuendigen so billing stops cleanly.",
      "To request full account deletion, data export (Art. 15 / 20 GDPR), or scan removal, submit a priority Privacy ticket below from the account email address — we verify ownership and process it within statutory deadlines.",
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
function boundedEditDistance(a: string, b: string, maxDist: number): number {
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

/**
 * Deterministic, typo-tolerant, zero-hallucination intent matcher covering
 * English & German customer queries and technical error codes.
 */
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

  const tokens = normalized
    .split(" ")
    .filter((t) => t.length >= 2);

  const scored: Array<{ topic: SupportTopic; score: number }> = [];

  for (const topic of SUPPORT_TOPICS) {
    let score = 0;

    // 1. High-precision phrase hits
    for (const phrase of topic.phrases) {
      const pNorm = normalizeSupportText(phrase);
      if (pNorm && normalized.includes(pNorm)) {
        score += 12;
      }
    }

    // 2. Keyword exact, prefix, substring & typo-tolerant fuzzy matches
    for (const keyword of topic.keywords) {
      const kNorm = normalizeSupportText(keyword);
      if (!kNorm) continue;

      if (kNorm.includes(" ")) {
        if (normalized.includes(kNorm)) {
          score += 8;
        }
        continue;
      }

      if (tokens.includes(kNorm)) {
        score += 5;
      } else if (
        kNorm.length >= 4 &&
        tokens.some((tok) => tok.length >= 4 && (tok.startsWith(kNorm) || kNorm.startsWith(tok)))
      ) {
        score += 3;
      } else if (kNorm.length >= 4 && normalized.includes(kNorm)) {
        score += 2;
      } else if (kNorm.length >= 5) {
        const maxDist = kNorm.length >= 8 ? 2 : 1;
        if (
          tokens.some(
            (tok) => tok.length >= 5 && boundedEditDistance(tok, kNorm, maxDist) <= maxDist,
          )
        ) {
          score += 4;
        }
      }
    }

    // 3. Title/question token overlap (gentle tie-breaker)
    const titleNorm = normalizeSupportText(`${topic.title} ${topic.shortQuestion}`);
    for (const tok of tokens) {
      if (tok.length >= 4 && titleNorm.includes(tok)) {
        score += 1;
      }
    }

    if (score > 0) {
      scored.push({ topic, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  const top = scored[0];
  if (!top || top.score < 3) {
    return {
      query: rawQuery,
      confidence: "low",
      bestMatch: null,
      alternatives: SUPPORT_TOPICS.slice(0, 4),
      suggestedCategory: "other",
    };
  }

  const confidence: "high" | "medium" | "low" =
    top.score >= 8 ? "high" : top.score >= 4 ? "medium" : "low";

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
