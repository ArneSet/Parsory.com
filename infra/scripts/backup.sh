#!/usr/bin/env bash
set -euo pipefail

# Atomic PostgreSQL backup for Parsory.com (Staging / Production)
# Usage: bash infra/scripts/backup.sh <staging|production> [backup_dir]

export PATH="/usr/local/bin:/opt/homebrew/bin:/Applications/Docker.app/Contents/Resources/bin:$PATH"

ENVIRONMENT="${1:-staging}"
ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
BACKUP_DIR="${2:-${ROOT_DIR}/.deploy/backups/${ENVIRONMENT}}"
mkdir -p "$BACKUP_DIR"

case "$ENVIRONMENT" in
  staging)
    CONTAINER="parsory-postgres-staging"
    ;;
  production)
    CONTAINER="parsory-postgres-prod"
    ;;
  *)
    echo "ERROR: Invalid environment '$ENVIRONMENT'. Use 'staging' or 'production'." >&2
    exit 1
    ;;
esac

if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER}$"; then
  echo "[backup] Container ${CONTAINER} is not running yet; skipping pre-deploy backup."
  exit 0
fi

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/parsory-${ENVIRONMENT}-${STAMP}.dump"
TMP_FILE="${OUT_FILE}.tmp"

echo "[backup] Dumping PostgreSQL from ${CONTAINER} -> ${OUT_FILE}..."
docker exec "$CONTAINER" sh -c 'PGPASSWORD="${POSTGRES_PASSWORD:-parsory_change_me}" pg_dump -U "${POSTGRES_USER:-parsory}" -d "${POSTGRES_DB:-parsory}" -Fc' > "$TMP_FILE"

if [ ! -s "$TMP_FILE" ]; then
  rm -f "$TMP_FILE"
  echo "ERROR: Backup dump is empty!" >&2
  exit 1
fi

mv "$TMP_FILE" "$OUT_FILE"
chmod 600 "$OUT_FILE"

# Retain last 14 backups to bound disk usage
ls -1t "${BACKUP_DIR}"/parsory-"${ENVIRONMENT}"-*.dump 2>/dev/null | tail -n +15 | xargs -r rm -f || true

echo "[backup] Completed: ${OUT_FILE} ($(wc -c < "$OUT_FILE") bytes)"
