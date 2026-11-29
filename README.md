# Parsory

> **The Sensory Layer for the Agentic Web.**
> *Machine perception, made visible. Parse. Perceive. Understand.*

Parsory analyzes any public website from an AI agent's perspective — checking `robots.txt` AI crawler policies, `/llms.txt`, raw HTTP vs. hydrated DOM (SSR gap), Schema.org JSON-LD, OpenGraph/canonical metadata, semantic landmark density, entity extraction, and generating ready-to-deploy `llms.txt` and machine-readable JSON outputs plus a downloadable Fix-Pack ZIP.

## Architecture (Phase 1 Foundation)
- **Web App & API**: Next.js (App Router, TypeScript strict, Tailwind CSS)
- **Database**: PostgreSQL 16 + Drizzle ORM
- **Queue, Rate Limiting & SSE Pub/Sub**: Redis 7 + BullMQ
- **Deterministic Scan Worker**: Playwright Headless Chromium (`linux/arm64` & `linux/amd64` native) + Cheerio + `@mozilla/readability`
- **Passwordless Auth**: 6-Digit OTP via Resend SDK + HttpOnly sliding sessions + anonymous scan claiming
- **Security**: Multi-layer SSRF shield (URL/protocol/port check, DNS A/AAAA IP pinning, private/loopback/IPv6 CIDR blocking, 3xx redirect re-validation, Playwright `context.route` sub-request guard, non-root isolated containers)

## Promotion Workflow
`Local Dev -> feat/* -> staging (Mac mini M4 :8111 / staging.parsory.com) -> main (Production :8110 / parsory.com)`

---
*Parsory.com — An Orchspire Product*
