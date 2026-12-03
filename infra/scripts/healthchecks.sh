#!/usr/bin/env bash
# Creates one Healthchecks.io check per cron job in vercel.json. The slug is the
# last segment of the cron path (/api/cron/cleanup -> cleanup), which is the
# slug the app pings. Safe to rerun: checks are upserted by slug.
#
#   infra/scripts/healthchecks.sh [--grace SECONDS] [--dry-run]
#
# Key: HEALTHCHECKS_API_KEY (project read-write API key) in .env.local.
# The app needs HEALTHCHECKS_PING_KEY (project settings > Ping key) separately.
source "$(dirname "$0")/lib.sh"


# Vercel may start a Hobby cron anywhere in its hour, so allow a full hour.
GRACE=3600
while [ $# -gt 0 ]; do
  case $1 in
    --grace) GRACE=$2; shift 2 ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h | --help) usage; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
done
need curl
need jq

VERCEL_JSON="${VERCEL_JSON:-$ROOT/vercel.json}"
[ -f "$VERCEL_JSON" ] || die "no vercel.json at the repo root"
jobs=$(jq -c '[.crons[]? | {slug: (.path | split("/") | last), schedule}]' "$VERCEL_JSON")
dupes=$(printf '%s' "$jobs" | jq -r 'group_by(.slug)[] | select(length > 1) | .[0].slug')
[ -z "$dupes" ] || die "these cron paths have more than one schedule, but a check has one: $dupes"
[ "$(printf '%s' "$jobs" | jq length)" -gt 0 ] || { echo "vercel.json has no crons"; finish; exit 0; }

KEY=$(require_env HEALTHCHECKS_API_KEY "Project > Settings > API Access > Create API key (read-write).")
AUTH="X-Api-Key: $KEY"
BASE=https://healthchecks.io/api/v3/checks/

current=$(api read GET "$BASE" "$AUTH" | jq -c '[.checks[]? | {slug, schedule, tz, grace}]')
while IFS=$'\t' read -r slug schedule; do
  want=$(jq -cn --arg s "$slug" --arg c "$schedule" --argjson g "$GRACE" '{slug: $s, schedule: $c, tz: "UTC", grace: $g}')
  if [ "$(printf '%s' "$current" | jq --argjson w "$want" 'index($w) != null')" = true ]; then
    echo "check $slug is up to date"
    continue
  fi
  pending "upsert check $slug ($schedule UTC, grace ${GRACE}s)"
  api write POST "$BASE" "$AUTH" \
    "$(printf '%s' "$want" | jq -c '. + {name: .slug, unique: ["slug"]}')" >/dev/null
done < <(printf '%s' "$jobs" | jq -r '.[] | [.slug, .schedule] | @tsv')

[ -n "$(env_get HEALTHCHECKS_PING_KEY)" ] ||
  echo "HEALTHCHECKS_PING_KEY is not set: copy the project's ping key, then  ! pbpaste | node .claude/skills/setup/scripts/env.mjs set HEALTHCHECKS_PING_KEY"
finish
