---
name: parsory-audit
description: Audit any public website with Parsory's Dual-Fetch (Raw HTTP vs. Headless Chromium) perception engine and generate a host-agnostic 10-file Headless Transformation Kit.
---

# Parsory Agent-Readability & Headless Bridge Skill

Use Parsory (`https://parsory.com/api/mcp` or `POST https://parsory.com/api/v1/scan`) to diagnose whether an application is perceivable, structured, and operable by AI agents without altering its human storefront.

## MCP Endpoint (Streamable HTTP)
- Endpoint: `https://parsory.com/api/mcp`
- Auth: `Authorization: Bearer prs_live_<key>` (Pro Continuous plan)
- Tools:
  1. `parsory_audit_url` — Run a deterministic Raw HTTP vs. Headless Chromium audit.
  2. `parsory_get_report` — Inspect 3-pillar scores (`perception`, `structure`, `operability`), Open-Protocol matrix, and `generativeUiPreview`.
  3. `parsory_generate_headless_kit` — Output all 10 SHA-256 verified drop-in files (`llms.txt`, `llms-full.txt`, `well-known-mcp-server-card.json`, `well-known-api-catalog.json`, `mcp-server-starter.ts`, `markdown-middleware.ts`, `schema-org.jsonld`, `robots-ai-patch.txt`, `AI_IDE_FIX_PROMPT.md`, `MANIFEST.sha256`).
