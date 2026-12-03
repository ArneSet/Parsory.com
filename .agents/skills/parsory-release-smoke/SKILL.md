---
name: parsory-release-smoke
description: >-
  Runs Parsory's end-to-end pre-launch verification workflow: live HTTPS/HSTS
  and Cloudflare Tunnel checks, Private Preview Access Gate & Resend OTP tests,
  Stripe Sandbox credit-card checkout & webhook reconciliation, deterministic
  scanner engine checks, and real pilot validation against SocialNoob.com and
  parsory.com. Use before enabling public launch or after production deploys.
---

# Parsory Release Smoke & Pilot Verification

## Prerequisites
- Confirm `https://parsory.com/api/health` returns HTTP `200` with `postgres`, `redis`, `env`, and `worker` all `ok: true`.
- Confirm Stripe Sandbox webhook (`https://parsory.com/api/webhooks/stripe`) is registered and `STRIPE_WEBHOOK_SECRET` is configured in `~/.parsory/.env.prod`.

## Verification Steps

1. **Transport, Redirects & Headers**
   - Verify `http://parsory.com/` → `301` → `https://parsory.com/`.
   - Verify `https://www.parsory.com/pricing?ref=test` → `301` → `https://parsory.com/pricing?ref=test`.
   - Verify `Strict-Transport-Security`, CSP, `X-Frame-Options: DENY`, and zero third-party font/tracker requests.
   - Verify IONOS `MX` (`mx00`/`mx01.ionos.de`), Resend DKIM (`resend._domainkey`), and `staging.parsory.com` (`100.71.222.107`) remain intact.

2. **Private Preview Gate (when `ACCESS_GATE_ENABLED=true`)**
   - Verify non-whitelisted email to `POST /api/access/request-code` returns neutral HTTP `200` without sending email.
   - Verify whitelisted email receives a 6-digit Resend OTP and unlocks interactive actions (`/dashboard`, `POST /api/scan`, checkout).
   - Verify unauthenticated `POST /api/scan` returns `401` and `POST /api/webhooks/stripe` returns `400` (`Missing stripe-signature`, not `401`).

3. **Stripe Sandbox End-to-End Billing & Legal Flow**
   - Unlock via whitelisted email → sign in via 6-digit OTP → open `/pricing`.
   - Verify exact PAngV pricing (`8,99 €` Deep Audit Pass, `18,95 € / month` Pro Continuous), unticked `§ 356 Abs. 4/5 BGB` checkbox, and exact CTA `Jetzt zahlungspflichtig buchen — Proceed to Checkout`.
   - Complete a Sandbox Deep Audit Pass purchase (`4242 4242 4242 4242`), verify webhook delivery (`200`), verify `+5` credits in `/dashboard`, and download a Fix-Pack ZIP.
   - Complete a Sandbox Pro Continuous subscription (`4242...`), verify Pro status, test Stripe Billing Portal, and test 2-step `§ 312k BGB` cancellation at `/kuendigen` + Resend receipt.

4. **Pilot Transformation Audit (`SocialNoob.com` + Dogfooding `parsory.com`)**
   - Scan `SocialNoob.com` (and `https://parsory.com` once public) end-to-end.
   - Audit every score component (SSR retention, AI crawler rules, semantic DOM density, JSON-LD, `/llms.txt`, Fix-Pack ZIP contents) for deterministic accuracy and real developer actionability.
   - Confirm `Accept: text/markdown` on `https://parsory.com/` returns `Content-Type: text/markdown; charset=utf-8`.
