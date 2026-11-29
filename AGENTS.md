# AGENTS.md — Operational Rules & Phase 2 UI Handoff Contract for Parsory.com

## 1. Mission & Brand Architecture
- **Product**: **Parsory** (`https://parsory.com` — *"The Sensory Layer for the Agentic Web."* / *"Machine perception, made visible."* / *"Parse. Perceive. Understand."*)
- **Publisher Footer**: `Parsory.com — An Orchspire Product`
- **Core Stack**:
  - Next.js 16 App Router (TypeScript strict, Tailwind CSS v4)
  - PostgreSQL 16 + Drizzle ORM (`src/db/schema.ts`, migrations in `drizzle/`)
  - Redis 7 + BullMQ (`src/lib/queue.ts`, `src/lib/redis.ts`)
  - Dedicated Playwright ARM64/AMD64 Worker (`src/worker/index.ts`, `Dockerfile.worker`)
  - Passwordless 6-Digit OTP Auth via Resend (`src/lib/auth/*`, `src/app/api/auth/*`)

## 2. Phase 2 Handoff Contract (Claude Fable 5.2 — Sensory UI & Three.js)
**DO NOT MODIFY** during Phase 2 UI upgrades:
- `src/app/api/**` (all REST, SSE, Fix-Pack ZIP, Badge, Auth, Projects, API Keys routes)
- `src/db/**` & `drizzle/**`
- `src/lib/security/**`, `src/lib/scanner/**`, `src/lib/auth/**`, `src/lib/redis.ts`, `src/lib/queue.ts`
- `src/worker/**`
- `Dockerfile`, `Dockerfile.worker`, `docker-compose.*.yml`, `infra/**`, `.github/workflows/**`

**SAFE TO UPGRADE & REPLACE IN PHASE 2**:
- `src/components/brand/ParsoryRibbonLogo.tsx` & `ApertureSpinner.tsx`
- `src/components/scanner/HeroScanner.tsx` (`data-phase2-slot="hero-command-scanner"`) — backed by `useScanLauncher()`
- `src/components/scanner/SensoryLayersStorySection.tsx` (`data-phase2-slot="sensory-scroll-story"`) — drop-in mount point for `@react-three/fiber` + GSAP ScrollTrigger 5-Layer Glass Stack (`Perceive -> Parse -> Structure -> Extract -> Understand`)
- `src/components/results/ScanResultsView.tsx` (`data-phase2-slot="scan-results-view"`), `DomTreeExplorer.tsx`, `MachineOutputTabs.tsx`, `BadgeEmbedCard.tsx`
- `src/components/layout/TopNavbar.tsx`, `AuthModal.tsx`, `Footer.tsx`
- `src/components/dashboard/DashboardClient.tsx`

**Shared Contracts**:
- Types: `src/types/scan.ts`
- Hooks: `src/hooks/useScanLauncher.ts`, `src/hooks/useScanStream.ts`, `src/hooks/useAuthModal.ts`
- CSS Design Tokens (`src/app/globals.css`): `--bg-obsidian` (`#0B0B12`), `--bg-slate` (`#131320`), `--bg-elevated` (`#1A1A2E`), `--brand-indigo` (`#6A5CFF`), `--brand-aurora` (`#A855F7`), `--brand-ember` (`#FF8A3D`), `--signal-mint` (`#34D399`), `--signal-danger` (`#F43F5E`), `--text-mist` (`#E6E9F5`), `--text-graphite` (`#9BA3B3`).

## 3. Mac mini M4 Coexistence Matrix (Strict Zero-Collision Ports)
| Project | Local Dev | Staging Loopback | Tailscale HTTPS | Production Loopback | Containers |
|---|---|---|---|---|---|
| `CandleHarvest.com` | `:8000` / `:5173` | `127.0.0.1:8081` | `:8449` | `127.0.0.1:8080` | `candleharvest-*` |
| `SocialNoob.com` | `:8020` / `:5174` | `127.0.0.1:8091` | `:8091` | `127.0.0.1:8090` | `socialnoob-*` |
| `Guildshire.com` / `Servermigo.com` | `:5175` | `127.0.0.1:8101` | `:8445` | `127.0.0.1:8100` | `guildshire-*` |
| **`Parsory.com`** | **`127.0.0.1:3010`** (PG `:5442`, Redis `:6389`) | **`127.0.0.1:8111`** (`staging.parsory.com`) | **`:8446`** | **`127.0.0.1:8110`** (`parsory.com`) | **`parsory-*`** |

## 4. Security Non-Negotiables
- `src/lib/security/ssrf-guard.ts` MUST stay active on every HTTP fetch, 3xx redirect hop, and Playwright sub-request (`context.route`).
- Worker container runs strictly non-root (`pwuser`) with `no-new-privileges:true` on isolated bridge networks (`parsory-staging-net` / `parsory-prod-net`).
- Anonymous scans ALWAYS work without login; anonymous scans automatically link via `parsory_anon_token` when the user completes 6-digit OTP verification.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
