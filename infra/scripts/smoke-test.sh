#!/usr/bin/env bash
set -euo pipefail

# Live HTTP + Health + Private Access Gate + SSRF Security Smoke Verification for Parsory.com
# Usage: bash infra/scripts/smoke-test.sh [base_url] [optional_env_file]

BASE_URL="${1:-http://127.0.0.1:8111}"
BASE_URL="${BASE_URL%/}"
ENV_FILE="${2:-}"

GATE_ENABLED="${ACCESS_GATE_ENABLED:-false}"
GATE_CODE=""
GATE_COOKIE=""

if [ -n "$ENV_FILE" ] && [ -f "$ENV_FILE" ]; then
  GATE_META="$(python3 - "$ENV_FILE" <<'PY'
import base64, hashlib, hmac, pathlib, re, sys

def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")

p = pathlib.Path(sys.argv[1])
vals = {}
for raw in p.read_text(encoding="utf-8").splitlines():
    line = raw.strip()
    if not line or line.startswith("#") or "=" not in line:
        continue
    k, v = line.split("=", 1)
    vals[k.strip()] = v.strip().strip('"').strip("'")

enabled = vals.get("ACCESS_GATE_ENABLED", "false").lower() == "true"
codes = [c.strip() for c in re.split(r"[,;\n\r]+", vals.get("ACCESS_GATE_CODES", "")) if len(c.strip()) >= 6]
first_code = codes[0] if codes else ""

probe_email = ""
for part in re.split(r"[,;\n\r]+", vals.get("ACCESS_GATE_ALLOWED_EMAILS", "")):
    entry = part.strip().lower()
    if not entry:
        continue
    if re.fullmatch(r"\*@[a-z0-9.-]+\.[a-z]{2,}", entry):
        probe_email = f"smoke@{entry[2:]}"
        break
    if re.fullmatch(r"[^\s@]+@[a-z0-9.-]+\.[a-z]{2,}", entry):
        probe_email = entry
        break

session_secret = vals.get("SESSION_SECRET", "").strip()
gate_cookie = ""
if probe_email and session_secret:
    encoded = b64url(probe_email.encode("utf-8"))
    sig = b64url(
        hmac.new(
            session_secret.encode("utf-8"),
            f"parsory-preview-email-v2:{probe_email}".encode("utf-8"),
            hashlib.sha256,
        ).digest()
    )
    gate_cookie = f"v2.{encoded}.{sig}"

print("true" if enabled else "false")
print(first_code)
print(gate_cookie)
PY
)"
  GATE_ENABLED="$(printf '%s\n' "$GATE_META" | sed -n '1p')"
  GATE_CODE="$(printf '%s\n' "$GATE_META" | sed -n '2p')"
  GATE_COOKIE="$(printf '%s\n' "$GATE_META" | sed -n '3p')"
elif [ -n "${ACCESS_GATE_CODES:-}" ]; then
  GATE_CODE="$(printf '%s' "${ACCESS_GATE_CODES}" | awk -F'[,;]' '{gsub(/^[ \t]+|[ \t]+$/, "", $1); print $1}')"
fi

echo "[smoke] Waiting for ${BASE_URL}/api/health..."
HEALTH_OK="false"
for attempt in $(seq 1 30); do
  BODY="$(curl -fsS --max-time 5 "${BASE_URL}/api/health" 2>/dev/null || true)"
  if echo "$BODY" | grep -q '"postgres":{"ok":true' \
    && echo "$BODY" | grep -q '"redis":{"ok":true' \
    && echo "$BODY" | grep -q '"env":{"ok":true'; then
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

curl_auth() {
  if [ "$GATE_ENABLED" = "true" ] && [ -n "$GATE_COOKIE" ]; then
    curl -H "Cookie: parsory_preview_access=${GATE_COOKIE}" "$@"
  elif [ "$GATE_ENABLED" = "true" ] && [ -n "$GATE_CODE" ]; then
    curl -H "x-parsory-access-code: ${GATE_CODE}" "$@"
  else
    curl "$@"
  fi
}

if [ "$GATE_ENABLED" = "true" ]; then
  echo "[smoke] Private Preview Access Gate is ENABLED — verifying public showcase + interactive lockout..."

  PUBLIC_HOME_CODE="$(curl -s -o /dev/null -w '%{http_code}' -H 'Accept: text/html' --max-time 10 "${BASE_URL}/")"
  if [ "$PUBLIC_HOME_CODE" != "200" ]; then
    echo "ERROR: Expected HTTP 200 on public landing page GET /, got ${PUBLIC_HOME_CODE}" >&2
    exit 1
  fi

  LOCKED_HTML_CODE="$(curl -s -o /dev/null -w '%{http_code}' -H 'Accept: text/html' --max-time 10 "${BASE_URL}/dashboard")"
  if [ "$LOCKED_HTML_CODE" != "307" ]; then
    echo "ERROR: Expected HTTP 307 redirect to /access for unauthenticated HTML GET /dashboard, got ${LOCKED_HTML_CODE}" >&2
    exit 1
  fi

  ACCESS_PAGE_CODE="$(curl -s -o /dev/null -w '%{http_code}' -H 'Accept: text/html' --max-time 10 "${BASE_URL}/access")"
  if [ "$ACCESS_PAGE_CODE" != "200" ]; then
    echo "ERROR: Expected HTTP 200 on /access gate page, got ${ACCESS_PAGE_CODE}" >&2
    exit 1
  fi

  LOCKED_API_CODE="$(curl -s -o /dev/null -w '%{http_code}' -X POST "${BASE_URL}/api/scan" -H 'Content-Type: application/json' -d '{"url":"https://example.com"}' --max-time 10)"
  if [ "$LOCKED_API_CODE" != "401" ]; then
    echo "ERROR: Expected HTTP 401 for unauthenticated POST /api/scan behind access gate, got ${LOCKED_API_CODE}" >&2
    exit 1
  fi

  LOCKED_AUTH_CODE="$(curl -s -o /dev/null -w '%{http_code}' -X POST "${BASE_URL}/api/auth/request-otp" -H 'Content-Type: application/json' -d '{"email":"outsider@example.com"}' --max-time 10)"
  if [ "$LOCKED_AUTH_CODE" != "401" ]; then
    echo "ERROR: Expected HTTP 401 for unauthenticated POST /api/auth/request-otp behind access gate, got ${LOCKED_AUTH_CODE}" >&2
    exit 1
  fi

  ROBOTS_BODY="$(curl -fsS --max-time 10 "${BASE_URL}/robots.txt")"
  if ! echo "$ROBOTS_BODY" | grep -q 'Disallow: /'; then
    echo "ERROR: Expected robots.txt to Disallow: / while Private Access Gate is enabled." >&2
    exit 1
  fi

  IMPRESSUM_CODE="$(curl -s -o /dev/null -w '%{http_code}' -H 'Accept: text/html' --max-time 10 "${BASE_URL}/impressum")"
  if [ "$IMPRESSUM_CODE" != "200" ]; then
    echo "ERROR: Statutory /impressum must remain HTTP 200 behind Private Access Gate, got ${IMPRESSUM_CODE}" >&2
    exit 1
  fi

  echo "[smoke] Public landing page, interactive lockout (/dashboard, /api/scan, /api/auth/*), /access gate, robots Disallow, and statutory /impressum verified."

  if [ -z "$GATE_COOKIE" ] && [ -z "$GATE_CODE" ]; then
    echo "ERROR: ACCESS_GATE_ENABLED=true but neither ACCESS_GATE_ALLOWED_EMAILS (+ SESSION_SECRET) nor ACCESS_GATE_CODES was available to run authenticated smoke checks." >&2
    exit 1
  fi
fi

echo "[smoke] Verifying Landing Page (GET /)..."
HTTP_CODE="$(curl_auth -s -o /dev/null -w '%{http_code}' -H 'Accept: text/html' --max-time 10 "${BASE_URL}/")"
if [ "$HTTP_CODE" != "200" ]; then
  echo "ERROR: Expected HTTP 200 on /, got ${HTTP_CODE}" >&2
  exit 1
fi

echo "[smoke] Verifying Dynamic SVG Badge (GET /api/badge/example.com)..."
BADGE_BODY="$(curl_auth -fsS --max-time 10 "${BASE_URL}/api/badge/example.com")"
if ! echo "$BADGE_BODY" | grep -q '<svg'; then
  echo "ERROR: Badge endpoint did not return SVG." >&2
  exit 1
fi

echo "[smoke] Verifying SSRF Shield blocks loopback http://127.0.0.1..."
SSRF_RESP="$(curl_auth -s -w '\n%{http_code}' -X POST "${BASE_URL}/api/scan" \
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
