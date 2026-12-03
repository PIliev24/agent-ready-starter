#!/usr/bin/env bash
# Adds the sending domain to Resend, prints its DNS records for Terraform, and
# writes a sending-only RESEND_API_KEY into .env.local. Safe to rerun: an
# existing domain is reused and an existing RESEND_API_KEY is kept.
#
#   infra/scripts/resend.sh --domain acme.com [--zone acme.com] [--region eu-west-1] [--verify] [--dry-run]
#
# Key: RESEND_ADMIN_API_KEY (full access) in .env.local. The app never gets it.
# --verify asks Resend to check DNS; run it after the records are applied.
source "$(dirname "$0")/lib.sh"


DOMAIN="" ZONE="" REGION=eu-west-1 VERIFY=0
while [ $# -gt 0 ]; do
  case $1 in
    --domain) DOMAIN=$2; shift 2 ;;
    --zone) ZONE=$2; shift 2 ;;
    --region) REGION=$2; shift 2 ;;
    --verify) VERIFY=1; shift ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h | --help) usage; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
done
[ -n "$DOMAIN" ] || { usage; die "--domain is required"; }
ZONE=${ZONE:-$DOMAIN}
need curl
need jq

KEY=$(require_env RESEND_ADMIN_API_KEY "Create a full-access key at https://resend.com/api-keys.")
AUTH="Authorization: Bearer $KEY"
BASE=https://api.resend.com

domain_id=$(api read GET "$BASE/domains" "$AUTH" | jq -r --arg d "$DOMAIN" '.data[]? | select(.name == $d) | .id' | head -1)
if [ -n "$domain_id" ]; then
  echo "domain $DOMAIN exists"
else
  pending "add domain $DOMAIN in $REGION"
  domain_id=$(api write POST "$BASE/domains" "$AUTH" "$(jq -cn --arg d "$DOMAIN" --arg r "$REGION" '{name: $d, region: $r}')" | jq -r '.id // empty')
  [ -n "$domain_id" ] && echo "added domain $DOMAIN"
fi

if [ -n "$domain_id" ]; then
  details=$(api read GET "$BASE/domains/$domain_id" "$AUTH")
  echo "status: $(printf '%s' "$details" | jq -r '.status')"
  echo "DNS records for infra/terraform/live/terraform.tfvars (public values, not secrets):"
  echo "extra_dns_records = {"
  printf '%s' "$details" | jq -r --arg z "$ZONE" '
    .records[] |
    (if (.name | endswith($z)) then .name else "\(.name).\($z)" end) as $fqdn |
    "  resend_\(.record | ascii_downcase)_\(.type | ascii_downcase) = { name = \"\($fqdn)\", type = \"\(.type)\", content = \"\(.value)\"\(if .priority then ", priority = \(.priority)" else "" end) }"'
  echo "}"
  if [ "$VERIFY" = 1 ]; then
    pending "ask Resend to verify $DOMAIN"
    api write POST "$BASE/domains/$domain_id/verify" "$AUTH" '{}' >/dev/null
  fi
fi

if [ -n "$(env_get RESEND_API_KEY)" ]; then
  echo "RESEND_API_KEY is set in .env.local"
else
  pending "create a sending-only API key and set RESEND_API_KEY"
  if [ "$DRY_RUN" = 0 ]; then
    [ -n "$domain_id" ] || die "no domain id, cannot scope the key"
    api write POST "$BASE/api-keys" "$AUTH" \
      "$(jq -cn --arg n "$DOMAIN app" --arg d "$domain_id" '{name: $n, permission: "sending_access", domain_id: $d}')" |
      jq -j '.token // empty' | env_set RESEND_API_KEY
    echo "push it to Vercel: node .claude/skills/setup/scripts/env.mjs push vercel:production RESEND_API_KEY"
  fi
fi
finish
