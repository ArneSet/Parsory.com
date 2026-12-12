#!/usr/bin/env bash
set -euo pipefail

# Staging Deployment Script for Parsory.com (Mac mini M4 — 127.0.0.1:8111 -> staging.parsory.com)
# Mirrors Servermigo/Guildshire operational pattern: adopts Compose project, seeds ~/.parsory/.env.staging,
# backs up PostgreSQL, rolls out Web + Playwright ARM64 Worker, runs Drizzle migrations automatically,
# verifies /api/health + SSRF Shield, and rolls back automatically on failure.

export PATH="/usr/local/bin:/opt/homebrew/bin:/Applications/Docker.app/Contents/Resources/bin:$PATH"
if [ -n "${DOCKER_CONFIG:-}" ] && [ -d "$DOCKER_CONFIG/bin" ]; then
  export PATH="$DOCKER_CONFIG/bin:$PATH"
fi

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT_DIR"

ENV_FILE_ARG="${1:-}"
DEPLOY_DIR="$ROOT_DIR/.deploy"
mkdir -p "$DEPLOY_DIR"

COMMIT_SHA="$(git rev-parse --short=12 HEAD 2>/dev/null || echo 'local')"
FULL_SHA="$(git rev-parse HEAD 2>/dev/null || echo 'local')"
DEPLOY_TS="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
COMPOSE_FILE="docker-compose.staging.yml"
STAGING_PORT="${PARSORY_STAGING_PORT:-8111}"

echo "================================================================"
echo "Deploying Parsory.com STAGING (127.0.0.1:${STAGING_PORT})"
echo "Commit    : $COMMIT_SHA"
echo "Timestamp : $DEPLOY_TS"
echo "================================================================"

PERSIST_ENV_DIR="$HOME/.parsory"
mkdir -p "$PERSIST_ENV_DIR"
chmod 700 "$PERSIST_ENV_DIR"

safe_copy_env() {
  local src="$1"
  local dst="$2"
  if [ -e "$dst" ] && [ "$src" -ef "$dst" ]; then
    return 0
  fi
  cp "$src" "$dst"
}

if [ -n "$ENV_FILE_ARG" ] && [ -f "$ENV_FILE_ARG" ]; then
  safe_copy_env "$ENV_FILE_ARG" .env.staging
  safe_copy_env "$ENV_FILE_ARG" "$PERSIST_ENV_DIR/.env.staging"
  chmod 600 .env.staging "$PERSIST_ENV_DIR/.env.staging"
elif [ ! -f ".env.staging" ]; then
  if [ -f "$PERSIST_ENV_DIR/.env.staging" ]; then
    safe_copy_env "$PERSIST_ENV_DIR/.env.staging" .env.staging
    chmod 600 .env.staging
  elif [ -f ".env.staging.example" ]; then
    echo "INFO: .env.staging not found; generating strong persistent secrets from .env.staging.example..."
    SESS_SEC="$(openssl rand -hex 32)"
    PG_PASS="$(openssl rand -hex 20)"
    RD_PASS="$(openssl rand -hex 20)"
    python3 - "$SESS_SEC" "$PG_PASS" "$RD_PASS" <<'PY'
import pathlib, sys
sess, pg, rd = sys.argv[1:]
text = pathlib.Path(".env.staging.example").read_text(encoding="utf-8")
text = (
    text.replace("CHANGE_ME_STAGING_SESSION_SECRET_64_HEX", sess)
        .replace("CHANGE_ME_STAGING_PG_PASSWORD", pg)
        .replace("CHANGE_ME_STAGING_REDIS_PASSWORD", rd)
)
pathlib.Path(".env.staging").write_text(text, encoding="utf-8")
PY
    chmod 600 .env.staging
    safe_copy_env .env.staging "$PERSIST_ENV_DIR/.env.staging"
    chmod 600 "$PERSIST_ENV_DIR/.env.staging"
  fi
fi

sync_env_secret() {
  local key="$1"
  local val="$2"
  if [ -z "$val" ]; then
    return 0
  fi
  python3 - ".env.staging" "$key" "$val" <<'PY'
import pathlib, sys
env_path, key, raw_val = pathlib.Path(sys.argv[1]), sys.argv[2], sys.argv[3]
list_keys = {"ACCESS_GATE_ALLOWED_EMAILS", "ACCESS_GATE_CODES"}
if key in list_keys:
    parts = [p.strip() for p in raw_val.replace("\r", "\n").splitlines() if p.strip()]
    val = ",".join(parts)
else:
    val = raw_val.replace("\r", "").replace("\n", "").strip()
if not val:
    sys.exit(0)
lines = env_path.read_text(encoding="utf-8").splitlines()
updated = False
out = []
prefix = f"{key}="
for line in lines:
    if line.startswith(prefix):
        out.append(f"{key}={val}")
        updated = True
    else:
        out.append(line)
if not updated:
    out.append(f"{key}={val}")
env_path.write_text("\n".join(out) + "\n", encoding="utf-8")
PY
}

sync_env_secret "RESEND_API_KEY" "${RESEND_API_KEY:-}"
sync_env_secret "PARSORY_FROM_EMAIL" "${PARSORY_FROM_EMAIL:-}"
case "${STRIPE_SECRET_KEY:-}" in
  sk_live_*)
    echo "WARN: Refusing to sync sk_live_ Stripe key into STAGING (.env.staging). Use sk_test_ for staging." >&2
    ;;
  *)
    sync_env_secret "STRIPE_SECRET_KEY" "${STRIPE_SECRET_KEY:-}"
    ;;
esac
case "${NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:-}" in
  pk_live_*)
    echo "WARN: Refusing to sync pk_live_ Stripe key into STAGING (.env.staging). Use pk_test_ for staging." >&2
    ;;
  *)
    sync_env_secret "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY" "${NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:-}"
    ;;
esac
sync_env_secret "STRIPE_WEBHOOK_SECRET" "${STRIPE_WEBHOOK_SECRET:-}"
sync_env_secret "STRIPE_PRICE_AUDIT_PASS" "${STRIPE_PRICE_AUDIT_PASS:-}"
sync_env_secret "STRIPE_PRICE_PRO_MONTHLY" "${STRIPE_PRICE_PRO_MONTHLY:-}"
sync_env_secret "NEXT_PUBLIC_VAT_ID" "${NEXT_PUBLIC_VAT_ID:-}"
sync_env_secret "ACCESS_GATE_ENABLED" "${ACCESS_GATE_ENABLED:-}"
sync_env_secret "ACCESS_GATE_ALLOWED_EMAILS" "${ACCESS_GATE_ALLOWED_EMAILS:-}"
sync_env_secret "ACCESS_GATE_CODES" "${ACCESS_GATE_CODES:-}"
# Founder ticket alerts go to a subaddress of the service@ inbox: Purelymail
# delivers it to service@, but a stale Resend suppression on the bare address
# (from the old IONOS MX) can never swallow it. Override via the GitHub var.
sync_env_secret "PARSORY_SUPPORT_INBOX_EMAIL" "${PARSORY_SUPPORT_INBOX_EMAIL:-service+alerts@parsory.com}"

safe_copy_env .env.staging "$PERSIST_ENV_DIR/.env.staging"
chmod 600 .env.staging "$PERSIST_ENV_DIR/.env.staging"

# Clear synced app variables from the shell environment so empty CI exports
# (and blocked sk_live_/pk_live_ keys) cannot shadow --env-file .env.staging
# during Docker Compose interpolation or rollback.
unset \
  RESEND_API_KEY \
  PARSORY_FROM_EMAIL \
  STRIPE_SECRET_KEY \
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY \
  STRIPE_WEBHOOK_SECRET \
  STRIPE_PRICE_AUDIT_PASS \
  STRIPE_PRICE_PRO_MONTHLY \
  STRIPE_ALLOW_TEST_IN_PRIVATE_PROD \
  NEXT_PUBLIC_VAT_ID \
  PUBLIC_VAT_ID \
  ACCESS_GATE_ENABLED \
  ACCESS_GATE_ALLOWED_EMAILS \
  ACCESS_GATE_CODES \
  PARSORY_SUPPORT_INBOX_EMAIL

if [ -z "${COMPOSE_PROJECT_NAME:-}" ]; then
  EXISTING_PROJECT="$(docker inspect --format '{{index .Config.Labels "com.docker.compose.project"}}' parsory-web-staging 2>/dev/null || true)"
  if [ -n "$EXISTING_PROJECT" ]; then
    export COMPOSE_PROJECT_NAME="$EXISTING_PROJECT"
    echo "Adopted existing Compose project: $COMPOSE_PROJECT_NAME"
  else
    export COMPOSE_PROJECT_NAME="parsory-staging"
  fi
fi

PREV_W="$(docker inspect --format '{{.Config.Image}}' parsory-web-staging 2>/dev/null || true)"
PREV_K="$(docker inspect --format '{{.Config.Image}}' parsory-worker-staging 2>/dev/null || true)"
if [ -n "$PREV_W" ] && [ -n "$PREV_K" ]; then
  cat > "$DEPLOY_DIR/prev-staging-images.env" <<EOF
PREV_WEB_IMAGE="$PREV_W"
PREV_WORKER_IMAGE="$PREV_K"
EOF
fi
if [ -f "$DEPLOY_DIR/current_staging_sha" ]; then
  cp "$DEPLOY_DIR/current_staging_sha" "$DEPLOY_DIR/last_staging_sha"
fi

echo "0/4 Running Mac mini M4 coexistence preflight..."
bash infra/scripts/audit-mac-mini.sh staging

echo "1/4 Creating atomic PostgreSQL backup before rollout..."
bash infra/scripts/backup.sh staging "$DEPLOY_DIR/backups/staging"

echo "2/4 Rolling out Staging containers (Web + ARM64 Playwright Worker + Postgres + Redis)..."
if [ -n "${WEB_IMAGE:-}" ] && [ -n "${WORKER_IMAGE:-}" ]; then
  docker compose --env-file .env.staging -f "$COMPOSE_FILE" pull
  if ! docker compose --env-file .env.staging -f "$COMPOSE_FILE" up -d --no-build --remove-orphans; then
    echo "ERROR: Staging startup failed; last parsory-web-staging logs:" >&2
    docker logs --tail 40 parsory-web-staging 2>&1 || true
    echo "ERROR: Triggering rollback..." >&2
    bash infra/scripts/rollback.sh staging || true
    exit 1
  fi
else
  if ! docker compose --env-file .env.staging -f "$COMPOSE_FILE" up -d --build --remove-orphans; then
    echo "ERROR: Staging build/startup failed; last parsory-web-staging logs:" >&2
    docker logs --tail 40 parsory-web-staging 2>&1 || true
    echo "ERROR: Triggering rollback..." >&2
    bash infra/scripts/rollback.sh staging || true
    exit 1
  fi
fi

echo "3/4 Running Staging Healthcheck, Badge & SSRF Shield smoke checks..."
if ! bash infra/scripts/smoke-test.sh "http://127.0.0.1:${STAGING_PORT}" ".env.staging"; then
  echo "ERROR: Staging smoke tests FAILED; triggering automatic rollback..."
  bash infra/scripts/rollback.sh staging || true
  exit 1
fi

echo "4/4 Recording Staging deployment metadata..."
echo "$FULL_SHA" > "$DEPLOY_DIR/current_staging_sha"
python3 - "$FULL_SHA" "$COMMIT_SHA" "${WEB_IMAGE:-local-build}" "${WORKER_IMAGE:-local-build}" "$DEPLOY_TS" "$DEPLOY_DIR" "$STAGING_PORT" <<'PY'
import json, pathlib, sys
full_sha, short_sha, w_img, k_img, ts, ddir, port = sys.argv[1:]
rec = {
    "environment": "staging",
    "commit_sha": full_sha,
    "short_sha": short_sha,
    "web_image": w_img,
    "worker_image": k_img,
    "deployed_at": ts,
    "result": "PASSED",
    "staging_url": f"http://127.0.0.1:{port}",
}
p = pathlib.Path(ddir)
(p / "latest-staging.json").write_text(json.dumps(rec, indent=2) + "\n", encoding="utf-8")
with (p / "staging-deployments.jsonl").open("a", encoding="utf-8") as fh:
    fh.write(json.dumps(rec) + "\n")
print("Recorded deployment:", json.dumps(rec))
PY

echo "Staging deployment healthy on http://127.0.0.1:${STAGING_PORT}"
