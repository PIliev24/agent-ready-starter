#!/usr/bin/env bash
# Runs terraform in infra/terraform/live with credentials from .env.local.
#
#   infra/scripts/tf.sh init -backend-config=backend.hcl
#   infra/scripts/tf.sh plan -target=module.neon
#
# Maps each .env.local name to the TF_VAR_ name the live root reads, plus the
# R2 state keys to AWS_* for the S3 backend. Values never reach the terminal.
# apply, destroy, import and state edits refuse to run inside an agent session:
# the founder runs the first apply in their own terminal, CI runs the rest.
source "$(dirname "$0")/lib.sh"

# .env.local name -> TF_VAR_ name. infra.yml maps the same GitHub secrets.
CREDENTIALS="
TF_GITHUB_TOKEN:github_token
VERCEL_TOKEN:vercel_api_token
NEON_API_KEY:neon_api_key
CLOUDFLARE_API_TOKEN:cloudflare_api_token
SENTRY_API_TOKEN:sentry_token
POSTHOG_PERSONAL_API_KEY:posthog_api_key
STRIPE_SECRET_KEY:stripe_secret_key
OPENROUTER_MANAGEMENT_KEY:openrouter_management_key
R2_STATE_ACCESS_KEY_ID:state_access_key_id
R2_STATE_SECRET_ACCESS_KEY:state_secret_access_key
"

if [ "${1:-}" = --list ]; then
  for pair in $CREDENTIALS; do echo "${pair%%:*}"; done
  exit 0
fi

case "${1:-}" in
  apply | destroy | import | taint | untaint | force-unlock | state)
    if [ -n "${CLAUDECODE:-}${CLAUDE_CODE:-}${CURSOR_AGENT:-}${CODEX_SANDBOX:-}" ]; then
      die "agents never run 'terraform $1'. The founder runs it in their own terminal: infra/scripts/tf.sh $*"
    fi
    ;;
esac

need terraform
missing=""
for pair in $CREDENTIALS; do
  name=${pair%%:*}
  value=$(env_get "$name")
  if [ -n "$value" ]; then
    export "TF_VAR_${pair#*:}=$value"
  else
    missing="$missing $name"
  fi
done
[ -z "$missing" ] || echo "not in .env.local (fine until you plan that service):$missing" >&2

AWS_ACCESS_KEY_ID=$(env_get R2_STATE_ACCESS_KEY_ID)
AWS_SECRET_ACCESS_KEY=$(env_get R2_STATE_SECRET_ACCESS_KEY)
export AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY

exec terraform -chdir="$ROOT/infra/terraform/live" "$@"
