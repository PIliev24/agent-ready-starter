#!/usr/bin/env bash
# Behavior tests for infra/scripts. curl is stubbed: nothing leaves the machine.
# Each case checks what the founder sees, what would be sent, and that no
# secret from .env.local shows up in output or in curl's arguments.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPTS="$(dirname "$HERE")"
REPO="$(cd "$SCRIPTS/../.." && pwd)"
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
export STUB_DIR ENV_FILE
FAILS=0 CASES=0

# Distinct values, so a leak is easy to spot.
SECRETS="lin_api_SECRET1 xoxb-SECRET2 re_ADMIN_SECRET3 hc_SECRET4 re_NEWKEY_SECRET5"

new_case() {
  CASES=$((CASES + 1))
  CASE="$1"
  STUB_DIR="$WORK/$CASES"
  mkdir -p "$STUB_DIR/bin"
  cp "$HERE/curl" "$STUB_DIR/bin/curl"
  : >"$STUB_DIR/calls.log"
  : >"$STUB_DIR/argv.log"
  ENV_FILE="$STUB_DIR/.env.local"
  cat >"$ENV_FILE" <<ENV
LINEAR_API_KEY=lin_api_SECRET1
SLACK_BOT_TOKEN=xoxb-SECRET2
RESEND_ADMIN_API_KEY=re_ADMIN_SECRET3
HEALTHCHECKS_API_KEY=hc_SECRET4
ENV
}

# run SCRIPT ARGS...: output in $OUT, exit code in $CODE.
run() {
  set +e
  OUT=$(PATH="$STUB_DIR/bin:$PATH" "$SCRIPTS/$1" "${@:2}" 2>&1)
  CODE=$?
  set -e
}

fail() {
  FAILS=$((FAILS + 1))
  echo "FAIL [$CASE] $1"
  printf '%s\n' "$OUT" | while IFS= read -r l; do echo "    | $l"; done
}
expect_out() { grep -qF -- "$1" <<<"$OUT" || fail "output lacks: $1"; }
expect_code() { [ "$CODE" = "$1" ] || fail "exit $CODE, want $1"; }
expect_no_call() { ! grep -qE -- "$1" "$STUB_DIR/calls.log" || fail "unexpected call matching: $1"; }
expect_call() { grep -qE -- "$1" "$STUB_DIR/calls.log" || fail "missing call matching: $1"; }
expect_no_leak() {
  local s
  for s in $SECRETS; do
    if grep -qF "$s" <<<"$OUT" || grep -qF "$s" "$STUB_DIR/argv.log"; then fail "secret $s leaked to output or argv"; fi
  done
}

# ---- linear ------------------------------------------------------------------
linear_routes() {
  cat >"$STUB_DIR/route.sh" <<ROUTE
route() {
  case \$3 in
    *"teams("*) echo '{"data":{"teams":{"nodes":[{"id":"t1","key":"ENG","name":"Eng"}]}}}' ;;
    *"projects("*) echo '{"data":{"projects":{"nodes":[$1]}}}' ;;
    *"issues("*) echo '{"data":{"issues":{"nodes":[{"title":"Ship it"}]}}}' ;;
    *projectCreate*) echo '{"data":{"projectCreate":{"project":{"id":"p9","url":"u"}}}}' ;;
    *issueCreate*) echo '{"data":{"issueCreate":{"issue":{"identifier":"ENG-2"}}}}' ;;
  esac
}
ROUTE
}

new_case "linear dry-run lists only missing issues"
linear_routes '{"id":"p1"}'
run linear.sh --name Acme --issue "Ship it" --issue "Write copy" --dry-run
expect_code 0
expect_out 'issue "Ship it" exists'
expect_out 'would create issue "Write copy"'
expect_out "dry-run: 1 change(s) pending"
expect_no_call "mutation"
expect_no_leak

new_case "linear dry-run reports nothing when all exists"
linear_routes '{"id":"p1"}'
run linear.sh --name Acme --issue "Ship it" --dry-run
expect_out "nothing to create"

new_case "linear real run creates the project, then the issue in it"
linear_routes ''
run linear.sh --name Acme --issue "Write copy"
expect_code 0
expect_call "projectCreate"
expect_call 'issueCreate.*"projectId":"p9"'
expect_out 'created ENG-2 "Write copy"'
expect_no_leak

new_case "linear refuses without a key and names it"
linear_routes ''
: >"$ENV_FILE"
run linear.sh --name Acme --dry-run
expect_code 1
expect_out "LINEAR_API_KEY is not set"
expect_no_call "."

# ---- slack -------------------------------------------------------------------
slack_routes() {
  cat >"$STUB_DIR/route.sh" <<ROUTE
route() {
  case \$2 in
    *conversations.list*) echo '{"ok":true,"channels":[$1],"response_metadata":{"next_cursor":""}}' ;;
    *conversations.create*) echo '{"ok":true,"channel":{"id":"C1"}}' ;;
  esac
}
ROUTE
}

new_case "slack dry-run would create the alerts channel"
slack_routes '{"name":"general","is_archived":false}'
run slack.sh --name Acme --dry-run
expect_code 0
expect_out "would create #acme-alerts"
expect_out "SLACK_ALERTS_WEBHOOK_URL"
expect_no_call "conversations.create"
expect_no_leak

new_case "slack leaves an existing channel alone"
slack_routes '{"name":"acme-alerts","is_archived":false}'
run slack.sh --name acme
expect_out "#acme-alerts exists"
expect_no_call "conversations.create"

new_case "slack stops on an archived channel"
slack_routes '{"name":"acme-alerts","is_archived":true}'
run slack.sh --name acme
expect_code 1
expect_out "archived"

# ---- resend ------------------------------------------------------------------
resend_routes() {
  cat >"$STUB_DIR/route.sh" <<'ROUTE'
route() {
  case "$1 $2" in
    "GET https://api.resend.com/domains") echo '{"data":[{"id":"d1","name":"acme.com"}]}' ;;
    "GET https://api.resend.com/domains/d1") echo '{"status":"pending","records":[{"record":"DKIM","name":"resend._domainkey","type":"TXT","value":"p=MIGf"},{"record":"SPF","name":"send","type":"MX","value":"feedback-smtp.eu-west-1.amazonses.com","priority":10}]}' ;;
    "POST https://api.resend.com/api-keys") echo '{"id":"k1","token":"re_NEWKEY_SECRET5"}' ;;
  esac
}
ROUTE
}

new_case "resend dry-run prints DNS records and would create a key"
resend_routes
run resend.sh --domain acme.com --dry-run
expect_code 0
expect_out "domain acme.com exists"
expect_out 'resend_dkim_txt = { name = "resend._domainkey.acme.com", type = "TXT", content = "p=MIGf" }'
expect_out 'resend_spf_mx = { name = "send.acme.com", type = "MX", content = "feedback-smtp.eu-west-1.amazonses.com", priority = 10 }'
expect_out "would create a sending-only API key"
expect_no_call "^POST"
expect_no_leak

new_case "resend real run stores the new key without printing it"
resend_routes
run resend.sh --domain acme.com
expect_code 0
expect_out "set RESEND_API_KEY in .env.local"
expect_call '^POST https://api.resend.com/api-keys .*"permission":"sending_access"'
grep -q '^RESEND_API_KEY=re_NEWKEY_SECRET5$' "$ENV_FILE" || fail ".env.local lacks the new key"
expect_no_leak

new_case "resend keeps an existing app key"
resend_routes
echo "RESEND_API_KEY=re_existing" >>"$ENV_FILE"
run resend.sh --domain acme.com --dry-run
expect_out "nothing to create"

# ---- healthchecks ------------------------------------------------------------
hc_routes() {
  cat >"$STUB_DIR/route.sh" <<ROUTE
route() {
  case "\$1" in
    GET) echo '{"checks":[$1]}' ;;
    POST) STATUS=201; echo '{"slug":"x"}' ;;
  esac
}
ROUTE
  printf '%s' "$2" >"$STUB_DIR/vercel.json"
  export VERCEL_JSON="$STUB_DIR/vercel.json"
}
CRONS='{"crons":[{"path":"/api/cron/cleanup","schedule":"15 3 * * *"}]}'

new_case "healthchecks dry-run would add a missing check"
hc_routes '' "$CRONS"
run healthchecks.sh --dry-run
expect_code 0
expect_out "would upsert check cleanup (15 3 * * * UTC, grace 3600s)"
expect_no_call "^POST"
expect_no_leak

new_case "healthchecks reports nothing when the check matches"
hc_routes '{"slug":"cleanup","schedule":"15 3 * * *","tz":"UTC","grace":3600}' "$CRONS"
run healthchecks.sh --dry-run
expect_out "check cleanup is up to date"
expect_out "nothing to create"

new_case "healthchecks real run upserts by slug"
hc_routes '{"slug":"cleanup","schedule":"0 3 * * *","tz":"UTC","grace":3600}' "$CRONS"
run healthchecks.sh
expect_code 0
expect_call '^POST https://healthchecks.io/api/v3/checks/ .*"unique":\["slug"\]'
expect_no_leak

new_case "healthchecks refuses a job with two schedules"
hc_routes '' '{"crons":[{"path":"/api/cron/a","schedule":"0 1 * * *"},{"path":"/api/cron/a","schedule":"0 2 * * *"}]}'
run healthchecks.sh --dry-run
expect_code 1
expect_out "more than one schedule"
unset VERCEL_JSON

# ---- greptile ----------------------------------------------------------------
greptile_stub() {
  cat >"$STUB_DIR/bin/greptile" <<G
#!/usr/bin/env bash
case \$1 in
  --version) echo "greptile 3.4.1" ;;
  whoami) echo "Signed in as someone" ;;
  onboard) echo "Greptile onboarding: $1." ;;
esac
G
  chmod +x "$STUB_DIR/bin/greptile"
}

new_case "greptile reports done when onboarding is complete"
greptile_stub complete
run greptile.sh --dry-run
expect_out "Greptile is set up for this repo"
expect_out "nothing to create"

new_case "greptile hands the wizard to the founder"
greptile_stub "in progress"
run greptile.sh --dry-run
expect_out "greptile onboard"
expect_out "dry-run: 1 change(s) pending"

# ---- tf.sh -------------------------------------------------------------------
new_case "tf.sh refuses apply inside an agent session"
OUT=$(CLAUDECODE=1 "$SCRIPTS/tf.sh" apply 2>&1) && CODE=0 || CODE=$?
expect_code 1
expect_out "agents never run 'terraform apply'"

new_case "every credential tf.sh maps is wired in CI and in Terraform"
for name in $("$SCRIPTS/tf.sh" --list); do
  grep -q "secrets\.$name\b" "$REPO/.github/workflows/infra.yml" || { OUT="$name"; fail "infra.yml does not read secrets.$name"; }
  grep -q "^ *$name *= var\." "$REPO/infra/terraform/live/main.tf" || { OUT="$name"; fail "live/main.tf does not store $name as a GitHub secret"; }
done

echo "$CASES cases, $FAILS failed"
[ "$FAILS" = 0 ]
