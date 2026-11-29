#!/usr/bin/env sh
set -eu

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  echo "[parsory-web] Applying Drizzle migrations..."
  node ./dist/migrate.cjs
fi

echo "[parsory-web] Starting Next.js standalone server on ${HOSTNAME:-0.0.0.0}:${PORT:-3000}..."
exec node server.js
