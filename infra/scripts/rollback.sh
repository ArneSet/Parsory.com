#!/usr/bin/env bash
set -euo pipefail

# Automatic / Manual Rollback Helper for Parsory Staging or Production
# Usage:
#   rollback.sh [staging|production] [optional_git_ref]
#   rollback.sh <staging|production> <env_file> <prev_web_image> <prev_worker_image>

export PATH="/usr/local/bin:/opt/homebrew/bin:/Applications/Docker.app/Contents/Resources/bin:$PATH"

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT_DIR"

# Prevent empty or stale parent shell exports from shadowing --env-file during rollback.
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
  ACCESS_GATE_CODES

ENV_NAME="${1:-staging}"
case "$ENV_NAME" in
  staging)
    COMPOSE="docker-compose.staging.yml"
    DEFAULT_ENV=".env.staging"
    URL="http://127.0.0.1:${PARSORY_STAGING_PORT:-8111}"
    ;;
  prod|production)
    ENV_NAME="production"
    COMPOSE="docker-compose.prod.yml"
    DEFAULT_ENV=".env.prod"
    URL="http://127.0.0.1:${PARSORY_PROD_PORT:-8110}"
    ;;
  *)
    echo "ERROR: Invalid environment '$ENV_NAME'." >&2
    exit 1
    ;;
esac

if [ "$#" -ge 4 ]; then
  ENV_FILE="$2"
  export WEB_IMAGE="$3"
  export WORKER_IMAGE="$4"
  echo "[rollback] Reverting ${ENV_NAME} to ${WEB_IMAGE} & ${WORKER_IMAGE}..."
  docker compose --env-file "$ENV_FILE" -f "$COMPOSE" up -d --no-build --remove-orphans
  bash infra/scripts/smoke-test.sh "$URL" "$ENV_FILE"
  exit 0
fi

TARGET_REF="${2:-}"
DEPLOY_DIR="$ROOT_DIR/.deploy"

if [ -f "$DEPLOY_DIR/prev-${ENV_NAME}-images.env" ]; then
  # shellcheck disable=SC1090
  source "$DEPLOY_DIR/prev-${ENV_NAME}-images.env"
  if [ -n "${PREV_WEB_IMAGE:-}" ] && [ -n "${PREV_WORKER_IMAGE:-}" ]; then
    export WEB_IMAGE="$PREV_WEB_IMAGE"
    export WORKER_IMAGE="$PREV_WORKER_IMAGE"
    echo "[rollback] Reverting ${ENV_NAME} to previous container images..."
    docker compose --env-file "$DEFAULT_ENV" -f "$COMPOSE" up -d --no-build --remove-orphans
    bash infra/scripts/smoke-test.sh "$URL" "$DEFAULT_ENV"
    exit 0
  fi
fi

if [ -z "$TARGET_REF" ] && [ -f "$DEPLOY_DIR/last_${ENV_NAME}_sha" ]; then
  TARGET_REF="$(cat "$DEPLOY_DIR/last_${ENV_NAME}_sha")"
fi

if [ -n "$TARGET_REF" ]; then
  echo "[rollback] Checking out previous ref: $TARGET_REF"
  git checkout "$TARGET_REF"
  docker compose --env-file "$DEFAULT_ENV" -f "$COMPOSE" up -d --build --remove-orphans
  bash infra/scripts/smoke-test.sh "$URL" "$DEFAULT_ENV"
else
  echo "WARNING: No previous rollback image or SHA recorded for ${ENV_NAME}." >&2
  exit 1
fi
