#!/usr/bin/env bash
set -euo pipefail

# Production Deployment Script for Parsory.com (127.0.0.1:8110 -> parsory.com)
# Works identically on:
#   - Phase 1: Mac mini M4 ARM64 coexisting alongside Staging (:8111) and sibling apps
#   - Phase 2: Dedicated Linux (AMD64/ARM64) Production Hardware
#
# Usage:
#   bash infra/scripts/deploy-production.sh [optional_env_file]
#   bash infra/scripts/deploy-production.sh --init-only [optional_env_file]

export PATH="/usr/local/bin:/opt/homebrew/bin:/Applications/Docker.app/Contents/Resources/bin:$PATH"
if [ -n "${DOCKER_CONFIG:-}" ] && [ -d "$DOCKER_CONFIG/bin" ]; then
  export PATH="$DOCKER_CONFIG/bin:$PATH"
fi

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT_DIR"

INIT_ONLY="false"
ENV_FILE_ARG=""
for arg in "$@"; do
  case "$arg" in
    --init-only)
      INIT_ONLY="true"
      ;;
    *)
      if [ -z "$ENV_FILE_ARG" ]; then
        ENV_FILE_ARG="$arg"
      fi
      ;;
  esac
done

DEPLOY_DIR="$ROOT_DIR/.deploy"
mkdir -p "$DEPLOY_DIR"

COMMIT_SHA="$(git rev-parse --short=12 HEAD 2>/dev/null || echo 'local')"
FULL_SHA="$(git rev-parse HEAD 2>/dev/null || echo 'local')"
DEPLOY_TS="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
COMPOSE_FILE="docker-compose.prod.yml"
PROD_PORT="${PARSORY_PROD_PORT:-8110}"

echo "================================================================"
echo "Deploying Parsory.com PRODUCTION (127.0.0.1:${PROD_PORT})"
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
  safe_copy_env "$ENV_FILE_ARG" .env.prod
  safe_copy_env "$ENV_FILE_ARG" "$PERSIST_ENV_DIR/.env.prod"
  chmod 600 .env.prod "$PERSIST_ENV_DIR/.env.prod"
elif [ -f "$PERSIST_ENV_DIR/.env.prod" ]; then
  safe_copy_env "$PERSIST_ENV_DIR/.env.prod" .env.prod
  chmod 600 .env.prod
elif [ -f ".env.prod" ]; then
  safe_copy_env .env.prod "$PERSIST_ENV_DIR/.env.prod"
  chmod 600 .env.prod "$PERSIST_ENV_DIR/.env.prod"
elif [ -f ".env.prod.example" ]; then
  echo "[deploy-prod] Bootstrapping persistent $PERSIST_ENV_DIR/.env.prod from .env.prod.example..."
  SESS_SEC="$(openssl rand -hex 32)"
  PG_PASS="$(openssl rand -hex 20)"
  RD_PASS="$(openssl rand -hex 20)"
  OWNER_CODE="parsory-owner-$(openssl rand -hex 8)"
  python3 - "$SESS_SEC" "$PG_PASS" "$RD_PASS" "$OWNER_CODE" <<'PY'
import pathlib, sys
sess, pg, rd, owner_code = sys.argv[1:]
text = pathlib.Path(".env.prod.example").read_text(encoding="utf-8")
text = (
    text.replace("CHANGE_ME_PROD_SESSION_SECRET_64_HEX", sess)
        .replace("CHANGE_ME_PROD_PG_PASSWORD", pg)
        .replace("CHANGE_ME_PROD_REDIS_PASSWORD", rd)
        .replace("CHANGE_ME_OWNER_INVITE_CODE", owner_code)
)
pathlib.Path(".env.prod").write_text(text, encoding="utf-8")
PY
  chmod 600 .env.prod
  safe_copy_env .env.prod "$PERSIST_ENV_DIR/.env.prod"
  chmod 600 "$PERSIST_ENV_DIR/.env.prod"
  echo "[deploy-prod] Generated strong secrets and initial Private Preview invite code in $PERSIST_ENV_DIR/.env.prod"
  echo "[deploy-prod] Owner invite link: https://parsory.com/?invite=${OWNER_CODE}"
else
  echo "ERROR: Missing production env file and .env.prod.example." >&2
  exit 1
fi

sync_env_secret() {
  local key="$1"
  local val="$2"
  if [ -z "$val" ]; then
    return 0
  fi
  python3 - ".env.prod" "$key" "$val" <<'PY'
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
sync_env_secret "STRIPE_SECRET_KEY" "${STRIPE_SECRET_KEY:-}"
sync_env_secret "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY" "${NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:-}"
sync_env_secret "STRIPE_WEBHOOK_SECRET" "${STRIPE_WEBHOOK_SECRET:-}"
sync_env_secret "STRIPE_PRICE_AUDIT_PASS" "${STRIPE_PRICE_AUDIT_PASS:-}"
sync_env_secret "STRIPE_PRICE_PRO_MONTHLY" "${STRIPE_PRICE_PRO_MONTHLY:-}"
sync_env_secret "STRIPE_ALLOW_TEST_IN_PRIVATE_PROD" "${STRIPE_ALLOW_TEST_IN_PRIVATE_PROD:-}"
sync_env_secret "NEXT_PUBLIC_VAT_ID" "${NEXT_PUBLIC_VAT_ID:-}"
sync_env_secret "ACCESS_GATE_ENABLED" "${ACCESS_GATE_ENABLED:-}"
sync_env_secret "ACCESS_GATE_ALLOWED_EMAILS" "${ACCESS_GATE_ALLOWED_EMAILS:-}"
sync_env_secret "ACCESS_GATE_CODES" "${ACCESS_GATE_CODES:-}"
# Founder ticket alerts go to a subaddress of the service@ inbox: Purelymail
# delivers it to service@, but a stale Resend suppression on the bare address
# (from the old IONOS MX) can never swallow it. Override via the GitHub var.
sync_env_secret "PARSORY_SUPPORT_INBOX_EMAIL" "${PARSORY_SUPPORT_INBOX_EMAIL:-service+alerts@parsory.com}"

safe_copy_env .env.prod "$PERSIST_ENV_DIR/.env.prod"
chmod 600 .env.prod "$PERSIST_ENV_DIR/.env.prod"

# Clear synced app variables from the shell environment so empty CI exports
# (unset GitHub Actions vars/secrets exported as "") cannot shadow
# --env-file .env.prod during Docker Compose interpolation or rollback.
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

if [ "$INIT_ONLY" = "true" ]; then
  echo "[deploy-prod] --init-only complete. Review and edit $PERSIST_ENV_DIR/.env.prod before deploying."
  exit 0
fi

if [ -z "${COMPOSE_PROJECT_NAME:-}" ]; then
  EXISTING_PROJECT="$(docker inspect --format '{{index .Config.Labels "com.docker.compose.project"}}' parsory-web-prod 2>/dev/null || true)"
  if [ -n "$EXISTING_PROJECT" ]; then
    export COMPOSE_PROJECT_NAME="$EXISTING_PROJECT"
    echo "[deploy-prod] Adopted existing Compose project: $COMPOSE_PROJECT_NAME"
  else
    export COMPOSE_PROJECT_NAME="parsory-prod"
  fi
fi

PREV_W="$(docker inspect --format '{{.Config.Image}}' parsory-web-prod 2>/dev/null || true)"
PREV_K="$(docker inspect --format '{{.Config.Image}}' parsory-worker-prod 2>/dev/null || true)"
if [ -n "$PREV_W" ] && [ -n "$PREV_K" ]; then
  cat > "$DEPLOY_DIR/prev-production-images.env" <<EOF
PREV_WEB_IMAGE="$PREV_W"
PREV_WORKER_IMAGE="$PREV_K"
EOF
fi
if [ -f "$DEPLOY_DIR/current_production_sha" ]; then
  cp "$DEPLOY_DIR/current_production_sha" "$DEPLOY_DIR/last_production_sha"
fi

echo "0/4 Running host & coexistence preflight (port ${PROD_PORT})..."
bash infra/scripts/audit-mac-mini.sh production

echo "1/4 Creating atomic PostgreSQL backup before rollout..."
bash infra/scripts/backup.sh production "$DEPLOY_DIR/backups/production"

echo "2/4 Rolling out Production containers (Web + Playwright Worker + Postgres + Redis)..."
if [ -n "${WEB_IMAGE:-}" ] && [ -n "${WORKER_IMAGE:-}" ]; then
  docker compose --env-file .env.prod -f "$COMPOSE_FILE" pull
  if ! docker compose --env-file .env.prod -f "$COMPOSE_FILE" up -d --no-build --remove-orphans; then
    echo "ERROR: Production startup failed; last parsory-web-prod logs:" >&2
    docker logs --tail 40 parsory-web-prod 2>&1 || true
    echo "ERROR: Triggering rollback..." >&2
    bash infra/scripts/rollback.sh production || true
    exit 1
  fi
else
  if ! docker compose --env-file .env.prod -f "$COMPOSE_FILE" up -d --build --remove-orphans; then
    echo "ERROR: Production build/startup failed; last parsory-web-prod logs:" >&2
    docker logs --tail 40 parsory-web-prod 2>&1 || true
    echo "ERROR: Triggering rollback..." >&2
    bash infra/scripts/rollback.sh production || true
    exit 1
  fi
fi

echo "3/4 Running Production Healthcheck, Access Gate, Badge & SSRF Shield smoke checks..."
if ! bash infra/scripts/smoke-test.sh "http://127.0.0.1:${PROD_PORT}" ".env.prod"; then
  echo "ERROR: Production smoke tests FAILED; triggering automatic rollback..." >&2
  bash infra/scripts/rollback.sh production || true
  exit 1
fi

echo "4/4 Recording Production deployment metadata..."
echo "$FULL_SHA" > "$DEPLOY_DIR/current_production_sha"
python3 - "$FULL_SHA" "$COMMIT_SHA" "${WEB_IMAGE:-local-build}" "${WORKER_IMAGE:-local-build}" "$DEPLOY_TS" "$DEPLOY_DIR" "$PROD_PORT" <<'PY'
import json, pathlib, sys
full_sha, short_sha, w_img, k_img, ts, ddir, port = sys.argv[1:]
rec = {
    "environment": "production",
    "commit_sha": full_sha,
    "short_sha": short_sha,
    "web_image": w_img,
    "worker_image": k_img,
    "deployed_at": ts,
    "result": "PASSED",
    "production_url": f"http://127.0.0.1:{port}",
}
p = pathlib.Path(ddir)
(p / "latest-production.json").write_text(json.dumps(rec, indent=2) + "\n", encoding="utf-8")
with (p / "production-deployments.jsonl").open("a", encoding="utf-8") as fh:
    fh.write(json.dumps(rec) + "\n")
print("Recorded deployment:", json.dumps(rec))
PY

echo "[deploy-prod] Production rollout complete and verified on http://127.0.0.1:${PROD_PORT}"
