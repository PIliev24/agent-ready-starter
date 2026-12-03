#!/usr/bin/env bash
# Writes Terraform's `dotenv` output into .env.local without printing a value.
# Run after an apply. Usage: infra/scripts/pull-env.sh [--dry-run]
source "$(dirname "$0")/lib.sh"

[ "${1:-}" = --dry-run ] && DRY_RUN=1
need jq
need node

json=$("$ROOT/infra/scripts/tf.sh" output -json dotenv 2>/dev/null) || die "terraform output failed. Run infra/scripts/tf.sh init first, and apply at least once."
for key in $(printf '%s' "$json" | jq -r 'keys[]'); do
  printf '%s' "$json" | jq -j --arg k "$key" '.[$k]' | env_set "$key"
done
finish
