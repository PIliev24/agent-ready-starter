#!/usr/bin/env bash
# Creates the public #<name>-alerts channel, then prints how to add its webhook.
# Safe to rerun: an existing channel is left alone.
#
#   infra/scripts/slack.sh --name acme [--dry-run]
#
# Key: SLACK_BOT_TOKEN (xoxb-) in .env.local, from a Slack app with the
# channels:read and channels:manage bot scopes.
source "$(dirname "$0")/lib.sh"


NAME=""
while [ $# -gt 0 ]; do
  case $1 in
    --name) NAME=$2; shift 2 ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h | --help) usage; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
done
[ -n "$NAME" ] || { usage; die "--name is required"; }
need curl
need jq

CHANNEL=$(printf '%s-alerts' "$NAME" | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9_\n-' '-')
TOKEN=$(require_env SLACK_BOT_TOKEN "Create a Slack app with channels:read and channels:manage, install it, copy the Bot User OAuth Token.")
AUTH="Authorization: Bearer $TOKEN"

# slack read|write METHOD PATH [JSON]: the response, or exit with Slack's error code.
slack() {
  local res
  res=$(api "$1" "$2" "https://slack.com/api/$3" "$AUTH" "${4:-}")
  if [ "$(printf '%s' "$res" | jq '.ok == false')" = true ]; then
    die "Slack $3: $(printf '%s' "$res" | jq -r '.error')"
  fi
  printf '%s' "$res"
}

found="" cursor=""
while :; do
  page=$(slack read GET "conversations.list?types=public_channel&limit=1000&cursor=$cursor")
  found=$(printf '%s' "$page" | jq -r --arg c "$CHANNEL" '.channels[]? | select(.name == $c) | if .is_archived then "archived" else "active" end' | head -1)
  cursor=$(printf '%s' "$page" | jq -r '.response_metadata.next_cursor // empty')
  [ -n "$found" ] || [ -z "$cursor" ] && break
done

case $found in
  active) echo "#$CHANNEL exists" ;;
  archived) die "#$CHANNEL exists but is archived. Unarchive it in Slack, then rerun." ;;
  *)
    pending "create #$CHANNEL"
    slack write POST conversations.create "$(jq -cn --arg n "$CHANNEL" '{name: $n, is_private: false}')" >/dev/null
    [ "$DRY_RUN" = 1 ] || echo "created #$CHANNEL"
    ;;
esac

if [ -z "$(env_get SLACK_ALERTS_WEBHOOK_URL)" ]; then
  cat <<MSG
Webhook: Slack has no API that creates one, so the founder adds it once.
  1. https://api.slack.com/apps > your app > Incoming Webhooks > On.
  2. Add New Webhook to Workspace > pick #$CHANNEL > Allow.
  3. Copy the URL, then run:  ! pbpaste | node .claude/skills/setup/scripts/env.mjs set SLACK_ALERTS_WEBHOOK_URL
MSG
fi
finish
