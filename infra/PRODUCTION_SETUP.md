# Parsory.com — Production Deployment Runbook (Mac mini M4 → Dedicated Hardware)

> **Coexistence Architecture**: Production runs isolated on **`127.0.0.1:8110`** (`parsory-prod-net`, `parsory-*-prod`) cleanly alongside Staging (**`127.0.0.1:8111`**, `parsory-staging-net`, `parsory-*-staging`) and sibling apps (`CandleHarvest :8080/:8081`, `SocialNoob :8090/:8091`, `Guildshire :8100/:8101`).

---

## Phase 1: Initial Production Setup on Mac mini M4 (Invite-Only Private Preview)

### 1. Bootstrap persistent `~/.parsory/.env.prod` (Zero Secret Leaks)
On the Mac mini (inside your cloned repo or deployment workspace):

```bash
bash infra/scripts/deploy-production.sh --init-only
```

This creates `~/.parsory/.env.prod` (`chmod 600`) with:
- Cryptographically random 64-hex `SESSION_SECRET`, 40-hex `POSTGRES_PASSWORD`, and 40-hex `REDIS_PASSWORD`
- **`ACCESS_GATE_ENABLED=true`** (locked by default so `parsory.com` never launches publicly by accident!)
- An initial owner invite code (`ACCESS_GATE_CODES=parsory-owner-<random>`)

### 2. Configure Secrets & Invite Codes in `~/.parsory/.env.prod`
Edit `~/.parsory/.env.prod` (`nano ~/.parsory/.env.prod`) and populate:

```dotenv
# Private Preview Gate (Email Whitelist OTP via Resend + Internal CI Smoke-Test Code)
ACCESS_GATE_ENABLED=true
ACCESS_GATE_ALLOWED_EMAILS=service@parsory.com,info@parsory.com,tester@example.com
ACCESS_GATE_CODES=parsory-ci-smoke-<random-hex>

# Resend (6-Digit OTP, Private Preview Access Codes & § 312k BGB Cancellation Receipts)
RESEND_API_KEY=re_...
PARSORY_FROM_EMAIL=Parsory <noreply@parsory.com>

# Option A: Private Testing with Stripe Sandbox (ONLY allowed while ACCESS_GATE_ENABLED=true!)
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_AUDIT_PASS=price_1UiGxbK3S7JYfQOj9G5TKqLa
STRIPE_PRICE_PRO_MONTHLY=price_1UiGyVK3S7JYfQOjoiX92PMC
STRIPE_ALLOW_TEST_IN_PRIVATE_PROD=true

# Option B: Live Billing (required before setting ACCESS_GATE_ENABLED=false!)
# STRIPE_SECRET_KEY=sk_live_...
# NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
# STRIPE_WEBHOOK_SECRET=whsec_...
# STRIPE_PRICE_AUDIT_PASS=price_live_...
# STRIPE_PRICE_PRO_MONTHLY=price_live_...
# STRIPE_ALLOW_TEST_IN_PRIVATE_PROD=false

# Optional § 27a UStG VAT ID (leave empty until issued by BZSt; NEVER enter a Steuernummer)
NEXT_PUBLIC_VAT_ID=
```

### 3. Cloudflare Tunnel Ingress Rule (`parsory.com` → `127.0.0.1:8110`)
In your Mac mini Cloudflare Tunnel config (or Cloudflare Zero Trust Dashboard → Tunnels → Public Hostnames), add:
- **Hostname**: `parsory.com` → **Service**: `http://127.0.0.1:8110`
- **Hostname**: `www.parsory.com` → Redirect `301` to `https://parsory.com` (Cloudflare Redirect Rule)
- Keep existing `staging.parsory.com` → `http://127.0.0.1:8111` untouched.

### 4. Stripe Webhook Endpoint
In Stripe Dashboard (Sandbox for private test, or Live before public launch):
- **Endpoint URL**: `https://parsory.com/api/webhooks/stripe`
  *(Note: `/api/webhooks/stripe` and `/api/health` automatically bypass `ACCESS_GATE_ENABLED=true` and remain protected by Stripe's cryptographic HMAC `Stripe-Signature`.)*
- **Events**:
  - `checkout.session.completed`
  - `customer.subscription.created`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`
  - `invoice.payment_failed`
- Copy the signing secret (`whsec_...`) into `STRIPE_WEBHOOK_SECRET` in `~/.parsory/.env.prod`.

### 5. Deploy Production on Mac mini
Either push/merge into `main` (triggers `.github/workflows/deploy-production.yml` on the self-hosted Mac mini runner), OR run manually:

```bash
bash infra/scripts/deploy-production.sh "$HOME/.parsory/.env.prod"
```

The rollout script automatically:
1. Audits Mac mini port `:8110` coexistence (`audit-mac-mini.sh production`)
2. Takes an atomic PostgreSQL backup (`backup.sh production`)
3. Pulls/starts `parsory-postgres-prod`, `parsory-redis-prod`, `parsory-web-prod`, `parsory-worker-prod`
4. Runs Drizzle SQL migrations (`0000` + `0001`) automatically on container boot
5. Executes `smoke-test.sh` verifying `/api/health`, public landing page (`200`), outsider lockout on interactive routes (`307` on `/dashboard`, `401` on `/api/scan` & `/api/auth/request-otp`), `robots.txt` (`Disallow: /`), statutory `/impressum` (`200`), authenticated homepage (`200`), SVG badge, and SSRF Shield (`400` on `127.0.0.1`).

### 6. Inviting & Revoking Testers (Email Whitelist)
- **Add a tester**: append their email (or `*@company.com`) to `ACCESS_GATE_ALLOWED_EMAILS` in `~/.parsory/.env.prod` and restart `web` (`docker compose --env-file ~/.parsory/.env.prod -f docker-compose.prod.yml up -d web`).
- **How they enter**: public visitors can browse the landing page (`/`), `/pricing`, `/api-docs`, and statutory legal pages. Triggering any interactive feature (Scanner, Sign in, Checkout, Reports, Dashboard, or APIs) opens the Private Preview modal (or redirects direct links like `/dashboard` to `/access`) → enter whitelisted email → receive a single-use 6-digit code via Resend (valid 10 min, max 5 attempts; non-whitelisted emails receive no email and a neutral anti-enumeration response) → signed 30-day `HttpOnly` cookie!
- **Revoke a single tester**: remove their email from `ACCESS_GATE_ALLOWED_EMAILS` and restart `web`. Their cookie is invalidated immediately while your own cookie remains valid.
- **Automated CI smoke-test**: `infra/scripts/smoke-test.sh` automatically authenticates via a locally signed `v2` email-whitelist cookie (derived from `ACCESS_GATE_ALLOWED_EMAILS` + `SESSION_SECRET` in `.env.prod`) or an optional `ACCESS_GATE_CODES` fallback, so email-whitelist-only private preview requires no static passcode.
- **GitHub `production` environment**: configure `ACCESS_GATE_ENABLED=true` and `STRIPE_ALLOW_TEST_IN_PRIVATE_PROD=true` (while using Stripe Sandbox) as Environment Variables, and `ACCESS_GATE_ALLOWED_EMAILS` as an Environment Secret. Unset GitHub vars/secrets will not overwrite existing values in `~/.parsory/.env.prod`.

---

## Going Public (1-Switch Launch)

1. Switch Stripe in `~/.parsory/.env.prod` to **Live Mode** (`sk_live_`, `pk_live_`, live `whsec_`, live `price_...` for `8,99 €` and `18,95 €/Monat`).
2. Set:
   ```dotenv
   STRIPE_ALLOW_TEST_IN_PRIVATE_PROD=false
   ACCESS_GATE_ENABLED=false
   ```
   *(Safety rail: `/api/health` intentionally fails with `503` if `ACCESS_GATE_ENABLED=false` is combined with `sk_test_` in `APP_ENV=production`.)*
3. Redeploy (`bash infra/scripts/deploy-production.sh "$HOME/.parsory/.env.prod"`).
4. Verify `https://parsory.com/robots.txt` now opens for AI & search crawlers, and run Parsory against `https://parsory.com` to confirm a **100/100** Agent Readability score!

---

## Phase 2: Zero-Rewrite Migration to Dedicated Hardware (Linux AMD64 or ARM64)

Because `.github/workflows/deploy-production.yml` already publishes multi-arch images (`linux/arm64,linux/amd64`) to GHCR, moving Production off the Mac mini onto dedicated hardware takes 4 commands:

1. **Create fresh PostgreSQL dump on Mac mini**:
   ```bash
   bash infra/scripts/backup.sh production
   # Output: .deploy/backups/production/parsory-production-<TIMESTAMP>.dump
   ```
2. **Copy `~/.parsory/.env.prod` + latest `.dump` securely (`scp`)** to the new server (`chmod 600 ~/.parsory/.env.prod`).
3. **Start containers on the new server**:
   ```bash
   docker compose --env-file ~/.parsory/.env.prod -f docker-compose.prod.yml pull
   docker compose --env-file ~/.parsory/.env.prod -f docker-compose.prod.yml up -d postgres redis
   # Restore database dump
   docker cp parsory-production-<TIMESTAMP>.dump parsory-postgres-prod:/tmp/restore.dump
   docker exec parsory-postgres-prod sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists /tmp/restore.dump'
   docker exec parsory-postgres-prod rm -f /tmp/restore.dump
   # Bring up web + worker & verify
   bash infra/scripts/deploy-production.sh "$HOME/.parsory/.env.prod"
   ```
4. **Cut over DNS / Cloudflare Tunnel** for `parsory.com` to the new host, verify `/api/health`, then stop `parsory-*-prod` on the Mac mini (`docker compose -p parsory-prod -f docker-compose.prod.yml down`).
