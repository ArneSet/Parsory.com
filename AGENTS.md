# AGENTS.md — Product North Star, Operational Rules & Launch Guardrails for Parsory.com

## 1. Product North Star — The Bridge to the Agentic OS & Generative UI
- **Core Premise:** *"If my AI agent cannot perceive, operate, and transact with your service, I don't want your service."*
- **The Shift We Build For:** The interface of the future is ambient and agent-mediated — smart glasses (OpenAI, Meta, Google), voice assistants, and personal AI agents (Claude, ChatGPT, Microsoft Copilot) dynamically synthesize **Generative UI** tailored to each individual human in the exact moment they want to understand, compare, or buy.
- **Parsory's Mission:** **Parsory** (`https://parsory.com` — *"The Sensory Layer for the Agentic Web."* / *"Machine perception, made visible."* / *"Parse. Perceive. Understand."*) is **not** a vanity SEO linter. Parsory acts as the **bridge layer between any website/application and the Generative UI of the future** — analyzing and transforming websites and applications into **Agent-Ready Headless Services** with ease (few clicks, transparent euros) so businesses remain visible, operable, and transactable inside the Operating System / Models of the future.
- **Zero-Disruption Positioning ("The Second Door"):** We NEVER ask businesses to rebuild or abandon their existing website. Parsory leaves their human storefront untouched and adds the invisible Headless & Generative-UI layer beside it — opening a second door without closing the first.
- **Commercial "Trust-Then-Lock" Value Gate (NEVER Give Away Paid Artifacts Free):**
  - Free scans (`0 €`) prove deterministic technical mastery and make concrete business risk visible (*Loss Aversion*): full scores (Perception · Structure · Operability), SSR Reality Gap, AI Crawler Matrix, DOM map, extracted entities, all check findings (`summary`), the "Today / Blind Spot" Generative-UI preview, **exactly 1 complete top-blocker fix** (competence proof), and a **5-line teaser preview + file manifest** of the transformation kit.
  - Strictly **server-side gated** behind payment (`8,99 €` Deep Audit Pass or `18,95 €/mo` Pro Continuous): remaining fix playbooks (#2–#10), full `llms.txt` / `Raw JSON` copy & API payload, the complete **10-file host-agnostic Headless Transformation Kit ZIP**, programmatic CI/CD API keys (`POST /api/api-keys`), and the **Pro Remote MCP Server (`POST /api/mcp`)**.
- **Partner Ladder & Anti-Churn Architecture:**
  - `Free (0 €)` → `Deep Audit Pass (8,99 € one-time · 3 unlocks)` → `Pro Continuous (18,95 €/mo · up to 5 monitored domains, unlimited scans/unlocks on projects, CI/CD API & Remote MCP)` — intentionally capping Pro at 5 monitored domains (undercutting Cloudflare Pro's `$25/mo per single domain` host-agnostically) to preserve pricing headroom for a future Business/Agency tier (`49–79 €/mo`) and Phase-2 Managed Headless Edge (auto-synced live `/llms.txt` + MCP + agent citation telemetry).
- **Developer Credibility Standard:** We hand Parsory to real developers and founders. Every score, diagnostic, DOM diff, `llms.txt`, Schema.org blueprint, MCP/OpenAPI manifest, and Fix-Pack artifact MUST be deterministic, transparent, technically defensible, and genuinely actionable — zero AI-slop SaaS fluff, zero opaque black-box scoring.
- **Uncontested Competitive Wedge, Category Naming & Brutal Realism (vs. Commoditized Header Checkers):**
  - **NEVER position or label Parsory as an "Agent-Ready Scanner"** (Cloudflare `isitagentready.com` commoditized that label at `0 €`). Own the category **"Headless Surface Compiler & Hosted MCP Layer"** (*compile any website into a live, callable MCP server & Headless Agent Surface — host-agnostic, zero CDN lock-in*).
  - Build strictly where Cloudflare and edge-locked tools structurally leave gaps: **(1) Instant Hosted Live Domain MCP Server (`/api/surface/<domain>/mcp`) + Auto-Synced Hosted Headless Surface** (genuine recurring Pro retention), **(2) Dual-Fetch Chromium vs. Raw HTTP perception** (proving JS hydration blind spots), **(3) Host-agnostic 10-file Level 1 → Level 4/5 Transformation Kits** (Next.js/Vercel, Shopify, WordPress, Webflow, AWS, self-hosted — zero CDN lock-in), and **(4) Continuous multi-domain drift governance, CI/CD gates & longitudinal perception data**.
  - **Long-Term 4-Horizon North Star (Internal Reference Only — `docs/roadmap/PARSORY_LONG_TERM_VISION.md`):** `01 Web Intelligence → 02 Service Intelligence → 03 Physical Intelligence → 04 Spatial Intelligence` (pick-and-shovel infrastructure agnostic to who wins the Smart Glasses hardware war). Keep `03`/`04` strictly internal until `01`/`02` generate proven recurring revenue.
  - **Communication & Strategy Rule:** Zero sugarcoating, zero artificial optimism. Evaluate product decisions, market risks, conversion bottlenecks, and M&A/exit value with complete realism and engineering discipline.
- **Dogfooding & Real Pilot Validation:**
  - `Parsory.com` itself MUST operate as an exemplary headless, agent-native service (`Accept: text/markdown`, `/llms.txt`, `/llms-full.txt`, `/.well-known/mcp.json`, `/api/mcp`, `/openapi.json`, valid Schema.org JSON-LD, high-contrast obsidian precision UI).
  - **`SocialNoob.com`** (Orchspire's sibling product) serves as our first real end-to-end pilot customer to prove and refine the full *Scan → Diagnose → Transform → Agent-Operable* loop (and serve as our real Before→After proof case study) before broad public launch.
- **Publisher Footer:** `Parsory.com — An Orchspire Product`

## 2. Core Stack & Autonomous Operations
- **Stack:**
  - Next.js 16 App Router (`src/proxy.ts` middleware convention, TypeScript strict, Tailwind CSS v4, locally self-hosted `.woff2` fonts via `next/font/local`)
  - PostgreSQL 16 + Drizzle ORM (`src/db/schema.ts`, migrations in `drizzle/`)
  - Redis 7 + BullMQ (`src/lib/queue.ts`, `src/lib/redis.ts`)
  - Dedicated Playwright ARM64/AMD64 Worker (`src/worker/index.ts`, `Dockerfile.worker`)
  - Passwordless 6-Digit OTP Auth & Transactional Mail via Resend (`src/lib/auth/*`, `src/app/api/auth/*`)
  - Stripe Direct Monetization (`src/lib/billing/*`, `src/app/api/billing/*`, `src/app/api/webhooks/stripe`)
- **High-Autonomy Operations Principle:** Every customer-facing operational flow (self-serve Stripe Billing Portal, GoBD/§ 19 UStG PDF invoices, self-serve § 312k BGB cancellation, automated troubleshooting, and autonomous support handling on `service@parsory.com`) MUST maximize automation and minimize manual founder intervention.

## 3. 2026 German/EU Legal, Pricing & Stripe Guardrails
- **Statutory Citations (Late-2026 Baseline — ZERO Repealed Laws):**
  - Cite **`§ 5 DDG`** (NEVER `§ 5 TMG`), **`§ 18 Abs. 2 MStV`** (NEVER `§ 55 RStV`), **`§ 25 TDDDG`** + **`DSGVO`** (NEVER `TTDSG`), **`§ 36 VSBG`** (NEVER include the abolished EU ODR link `ec.europa.eu/consumers/odr`), **`§ 19 UStG`**, **`§§ 312g, 355, 356 Abs. 4/5 BGB`**, **`§ 312j Abs. 3 BGB`**, and **`§ 312k BGB`**.
  - **NEVER** publish a personal German *Steuernummer* (only optional `§ 27a UStG` VAT ID via `NEXT_PUBLIC_VAT_ID` once issued by BZSt).
  - Product UI stays crisp English; all statutory legal pages (`/impressum`, `/datenschutz`, `/agb`, `/widerruf` + EN aliases) stay bilingual DE/EN with German marked as *rechtsverbindliche Fassung*.
- **PAngV Exact Price Parity:** UI, `PreCheckoutModal`, legal texts, JSON-LD, `/llms*.txt`, and Stripe prices MUST match to the exact cent (`0 €` Free Tier, **`8,99 €`** Deep Audit Pass one-time / 3 unlocks, **`18,95 € / month`** Pro Continuous).
- **Stripe Mode Isolation:**
  - Staging uses **strictly** `STRIPE_*_SANDBOX` keys (`sk_test_` / `pk_test_`); `deploy-staging.sh` refuses `sk_live_` / `pk_live_`.
  - Production allows `sk_test_` **only** when BOTH `ACCESS_GATE_ENABLED=true` AND `STRIPE_ALLOW_TEST_IN_PRIVATE_PROD=true`. Public launch (`ACCESS_GATE_ENABLED=false`) hard-blocks `sk_test_` via `/api/health` (`503`).

## 4. Mac mini M4 Coexistence Matrix (Strict Zero-Collision Ports)
| Project | Local Dev | Staging Loopback | Tailscale HTTPS | Production Loopback | Containers |
|---|---|---|---|---|---|
| `CandleHarvest.com` | `:8000` / `:5173` | `127.0.0.1:8081` | `:8449` | `127.0.0.1:8080` | `candleharvest-*` |
| `SocialNoob.com` | `:8020` / `:5174` | `127.0.0.1:8091` | `:8091` | `127.0.0.1:8090` | `socialnoob-*` |
| `Guildshire.com` / `Servermigo.com` | `:5175` | `127.0.0.1:8101` | `:8445` | `127.0.0.1:8100` | `guildshire-*` |
| **`Parsory.com`** | **`127.0.0.1:3010`** (PG `:5442`, Redis `:6389`) | **`127.0.0.1:8111`** (`staging.parsory.com`) | **`:8446`** | **`127.0.0.1:8110`** (`parsory.com` via Cloudflare Tunnel) | **`parsory-*`** |

## 5. Security, Infrastructure & Git Non-Negotiables
- `src/lib/security/ssrf-guard.ts` MUST stay active on every HTTP fetch, 3xx redirect hop, and Playwright sub-request (`context.route`).
- Worker container runs strictly non-root (`pwuser`) with `no-new-privileges:true` on isolated bridge networks (`parsory-staging-net` / `parsory-prod-net`).
- Private Preview Access Gate (`src/lib/security/access-gate.ts`): uses Email Whitelist (`ACCESS_GATE_ALLOWED_EMAILS`) + 6-digit Resend OTP with anti-enumeration and instant per-email cookie revocation; `/api/health`, `/api/webhooks/stripe`, public showcase pages (`/` / `/pricing` / `/api-docs`), and statutory legal notices remain reachable while interactive actions/APIs stay hard-locked.
- Anonymous scans ALWAYS work without login (when not behind private preview gate); anonymous scans link automatically via `parsory_anon_token` upon 6-digit OTP verification.
- **Git & Script Discipline:** Never commit directly to `staging` or `main` (`feat/*` → `staging` → `main`). Never commit `.env`, secrets, or local media files. Keep `infra/scripts/*.sh` pure Unix LF and macOS Bash 3.2 compatible (avoid empty array expansion under `set -u`).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
