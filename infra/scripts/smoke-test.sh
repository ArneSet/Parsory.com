#!/usr/bin/env bash
set -euo pipefail

# Live HTTP + Health + SSRF Security Smoke Verification for Parsory.com
# Usage: bash infra/scripts/smoke-test.sh [base_url]

BASE_URL="${1:-http://127.0.0.1:8111}"
BASE_URL="${BASE_URL%/}"

echo "[smoke] Waiting for ${BASE_URL}/api/health..."
HEALTH_OK="false"
for attempt in $(seq 1 30); do
  BODY="$(curl -fsS --max-time 5 "${BASE_URL}/api/health" 2>/dev/null || true)"
  if echo "$BODY" | grep -q '"postgres":{"ok":true' && echo "$BODY" | grep -q '"redis":{"ok":true'; then
    HEALTH_OK="true"
    echo "[smoke] Healthcheck passed on attempt ${attempt}: ${BODY}"
    break
  fi
  sleep 2
done

if [ "$HEALTH_OK" != "true" ]; then
  echo "ERROR: /api/health did not become healthy at ${BASE_URL}" >&2
  exit 1
fi

echo "[smoke] Verifying Landing Page (GET /)..."
HTTP_CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "${BASE_URL}/")"
if [ "$HTTP_CODE" != "200" ]; then
  echo "ERROR: Expected HTTP 200 on /, got ${HTTP_CODE}" >&2
  exit 1
fi

echo "[smoke] Verifying Dynamic SVG Badge (GET /api/badge/example.com)..."
BADGE_BODY="$(curl -fsS --max-time 10 "${BASE_URL}/api/badge/example.com")"
if ! echo "$BADGE_BODY" | grep -q '<svg'; then
  echo "ERROR: Badge endpoint did not return SVG." >&2
  exit 1
fi

echo "[smoke] Verifying SSRF Shield blocks loopback http://127.0.0.1..."
SSRF_RESP="$(curl -s -w '\n%{http_code}' -X POST "${BASE_URL}/api/scan" \
  -H 'Content-Type: application/json' \
  -d '{"url":"http://127.0.0.1"}' \
  --max-time 10)"
SSRF_CODE="$(echo "$SSRF_RESP" | tail -n 1)"
SSRF_BODY="$(echo "$SSRF_RESP" | sed '$d')"

if [ "$SSRF_CODE" != "400" ]; then
  echo "ERROR: SSRF Shield FAILED! Expected HTTP 400 for http://127.0.0.1, got ${SSRF_CODE}: ${SSRF_BODY}" >&2
  exit 1
fi

echo "[smoke] SSRF Shield confirmed active (HTTP 400): ${SSRF_BODY}"
echo "[smoke] All Parsory smoke checks PASSED for ${BASE_URL}."
