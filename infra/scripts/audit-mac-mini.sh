#!/usr/bin/env bash
set -euo pipefail

# Mac mini M4 ARM64 Coexistence & Host Preflight Audit for Parsory.com
# Verifies zero collision with CandleHarvest (:8080/:8081), SocialNoob (:8090/:8091), and Guildshire/Servermigo (:8100/:8101).

export PATH="/usr/local/bin:/opt/homebrew/bin:/Applications/Docker.app/Contents/Resources/bin:$PATH"

TARGET_ENV="${1:-staging}"
case "$TARGET_ENV" in
  staging)
    TARGET_PORT="${PARSORY_STAGING_PORT:-8111}"
    EXPECTED_PREFIX="parsory-"
    ;;
  production)
    TARGET_PORT="${PARSORY_PROD_PORT:-8110}"
    EXPECTED_PREFIX="parsory-"
    ;;
  *)
    echo "ERROR: Invalid environment '$TARGET_ENV'. Use 'staging' or 'production'." >&2
    exit 1
    ;;
esac

echo "[audit] Architecture: $(uname -m)"
if [ "$(uname -m)" != "arm64" ] && [ "$(uname -m)" != "aarch64" ]; then
  echo "WARN: Expected ARM64 host architecture for Mac mini deployment."
fi

docker info >/dev/null 2>&1 || {
  echo "ERROR: Docker daemon is unreachable." >&2
  exit 1
}

for sibling in candleharvest socialnoob guildshire; do
  if docker ps --format '{{.Names}}' | grep -q "$sibling"; then
    echo "[audit] Coexistence check: ${sibling} containers detected and untouched."
  fi
done

if command -v lsof >/dev/null 2>&1; then
  PORT_PROCS="$(lsof -nP -iTCP:"${TARGET_PORT}" -sTCP:LISTEN || true)"
  if [ -n "$PORT_PROCS" ]; then
    OWNER="$(docker ps --format '{{.Names}} {{.Ports}}' | grep ":${TARGET_PORT}->" || true)"
    if [ -n "$OWNER" ] && echo "$OWNER" | grep -q "${EXPECTED_PREFIX}"; then
      echo "[audit] Port ${TARGET_PORT} is cleanly owned by ${OWNER}"
    elif echo "$PORT_PROCS" | grep -qi 'tailscale\|cloudflared'; then
      echo "[audit] Port ${TARGET_PORT} tunnel/tailscale listener present."
    else
      echo "ERROR: Port ${TARGET_PORT} is occupied by another process:" >&2
      echo "$PORT_PROCS" >&2
      exit 1
    fi
  else
    echo "[audit] Port ${TARGET_PORT} is free for Parsory (${TARGET_ENV})."
  fi
fi

echo "[audit] Coexistence preflight PASSED for ${TARGET_ENV} (port ${TARGET_PORT})."
