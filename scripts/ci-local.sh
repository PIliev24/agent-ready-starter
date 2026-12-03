#!/usr/bin/env bash
# Runs the CI workflow's check and e2e jobs on this machine, against a throwaway Postgres.
# Use it when GitHub Actions cannot run.
# Usage: PG_PORT=55432 E2E_PORT=3100 pnpm ci:local [check|e2e|all]
set -euo pipefail

stage=${1:-all}
pg_port=${PG_PORT:-55432}
e2e_port=${E2E_PORT:-3100}
container=app-ci-$pg_port

# .env.local may point at a hosted database. A clean worktree has none, like CI.
if [[ -e .env.local ]]; then
  echo "ci-local: .env.local found. Run from a clean git worktree." >&2
  exit 1
fi

pnpm install --frozen-lockfile

if [[ $stage == check || $stage == all ]]; then
  pnpm check
  bash scripts/audit-standards.sh
fi

if [[ $stage == e2e || $stage == all ]]; then
  docker rm -f "$container" >/dev/null 2>&1 || true
  docker run -d --rm --name "$container" \
    -e POSTGRES_USER=app -e POSTGRES_PASSWORD=app -e POSTGRES_DB=app \
    -p "127.0.0.1:$pg_port:5432" postgres:16 >/dev/null
  trap 'docker rm -f "$container" >/dev/null 2>&1 || true' EXIT
  until docker exec "$container" pg_isready -U app -d app >/dev/null 2>&1; do sleep 1; done

  export DATABASE_URL="postgresql://app:app@127.0.0.1:$pg_port/app"
  export E2E_DATABASE_URL=$DATABASE_URL E2E_PORT=$e2e_port CI=1
  pnpm db:migrate
  pnpm build
  pnpm exec playwright install chromium
  E2E_SKIP_BUILD=1 pnpm e2e
fi

echo "ci-local: $stage passed at $(git rev-parse HEAD)"
