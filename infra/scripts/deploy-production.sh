#!/usr/bin/env bash
set -euo pipefail

# Production Deployment Script for Parsory.com (127.0.0.1:8110 -> parsory.com)
# Performs coexistence preflight, atomic PostgreSQL backup, immutable image pull/up,
# Drizzle auto-migration, health + SSRF smoke verification, and rollback safety.

export PATH="/usr/local/bin:/opt/homebrew/bin:/Applications/Docker.app/Contents/Resources/bin:$PATH"
if [ -n "${DOCKER_CONFIG:-}" ] && [ -d "$DOCKER_CONFIG/bin" ]; then
  export PATH="$DOCKER_CONFIG/bin:$PATH"
fi

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT_DIR"

ENV_FILE="${1:-$HOME/.parsory/.env.prod}"
if [ ! -f "$ENV_FILE" ] && [ -f ".env.prod" ]; then
  ENV_FILE=".env.prod"
fi

if [ ! -f "$ENV_FILE" ]; then
  echo "ERROR: Missing production env file: ${ENV_FILE}" >&2
  exit 1
fi

PROD_PORT="${PARSORY_PROD_PORT:-8110}"
DEPLOY_DIR="$ROOT_DIR/.deploy"
mkdir -p "$DEPLOY_DIR"

PREV_W="$(docker inspect --format '{{.Config.Image}}' parsory-web-prod 2>/dev/null || true)"
PREV_K="$(docker inspect --format '{{.Config.Image}}' parsory-worker-prod 2>/dev/null || true)"
if [ -n "$PREV_W" ] && [ -n "$PREV_K" ]; then
  cat > "$DEPLOY_DIR/prev-production-images.env" <<EOF
PREV_WEB_IMAGE="$PREV_W"
PREV_WORKER_IMAGE="$PREV_K"
EOF
fi

bash infra/scripts/audit-mac-mini.sh production

if docker ps --format '{{.Names}}' | grep -q '^parsory-postgres-prod$'; then
  bash infra/scripts/backup.sh production "$DEPLOY_DIR/backups/production"
fi

echo "[deploy-prod] Deploying Parsory Production (127.0.0.1:${PROD_PORT})..."
if [ -n "${WEB_IMAGE:-}" ] && [ -n "${WORKER_IMAGE:-}" ]; then
  docker compose --env-file "$ENV_FILE" -f docker-compose.prod.yml pull
  docker compose --env-file "$ENV_FILE" -f docker-compose.prod.yml up -d --no-build --remove-orphans
else
  docker compose --env-file "$ENV_FILE" -f docker-compose.prod.yml up -d --build --remove-orphans
fi

if ! bash infra/scripts/smoke-test.sh "http://127.0.0.1:${PROD_PORT}"; then
  echo "ERROR: Production smoke test failed; rolling back..." >&2
  bash infra/scripts/rollback.sh production || true
  exit 1
fi

echo "[deploy-prod] Production rollout complete and verified on http://127.0.0.1:${PROD_PORT}"
