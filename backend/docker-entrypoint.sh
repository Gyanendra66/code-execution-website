#!/usr/bin/env bash
set -euo pipefail

# Wait for the database to be reachable before running migrations.
host_port="${DATABASE_HOST:-db}:${DATABASE_PORT:-5432}"
echo "[entrypoint] waiting for postgres at ${host_port}..."
for _ in $(seq 1 60); do
  if nc -z "${host_port%%:*}" "${host_port##*:}" 2>/dev/null; then
    echo "[entrypoint] postgres is up"
    break
  fi
  sleep 1
done

echo "[entrypoint] applying database migrations"
alembic upgrade head

echo "[entrypoint] starting: $*"
exec "$@"
