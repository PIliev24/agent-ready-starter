#!/usr/bin/env bash
# Starts the Docker Postgres from docker-compose.yml and migrates it.
# Usage: LOCAL_PG_PORT=5432 pnpm db:local
set -euo pipefail

port=${LOCAL_PG_PORT:-5432}
export LOCAL_PG_PORT=$port
docker compose up -d --wait postgres

export DATABASE_URL="postgresql://app:app@127.0.0.1:$port/app"
pnpm db:migrate
echo "db-local: ready. Put this line in .env.local:"
echo "DATABASE_URL=$DATABASE_URL"
