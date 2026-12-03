# Shared helpers for infra/scripts. Source it, do not run it.
# Bash 3.2 compatible (the macOS default).
# shellcheck shell=bash

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT/.env.local}"
ENV_TOOL="$ROOT/.claude/skills/setup/scripts/env.mjs"
DRY_RUN=0
PENDING=0

die() {
  echo "error: $*" >&2
  exit 1
}

# usage: print the script's header comment.
usage() {
  awk 'NR == 1 || /shellcheck/ || (!started && /^$/) { next }
       /^#/ { started = 1; sub(/^# ?/, ""); print; next }
       { exit }' "$0"
}

need() {
  command -v "$1" >/dev/null 2>&1 || die "$1 is not installed"
}

# env_get NAME: the value from the environment, else from .env.local. Empty when unset.
env_get() {
  local name=$1 line value
  if [ -n "${!name:-}" ]; then
    printf '%s' "${!name}"
    return 0
  fi
  [ -f "$ENV_FILE" ] || return 0
  while IFS= read -r line || [ -n "$line" ]; do
    if [[ $line =~ ^[[:space:]]*(export[[:space:]]+)?([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*=(.*)$ ]] && [ "${BASH_REMATCH[2]}" = "$name" ]; then
      value=${BASH_REMATCH[3]}
      value=${value#"${value%%[![:space:]]*}"}
      value=${value%"${value##*[![:space:]]}"}
      case $value in
        \"*\") value=${value#\"} value=${value%\"} ;;
        \'*\') value=${value#\'} value=${value%\'} ;;
      esac
      printf '%s' "$value"
      return 0
    fi
  done <"$ENV_FILE"
}

# require_env NAME HINT: the value, or exit naming the missing key (never its value).
require_env() {
  local value
  value=$(env_get "$1")
  [ -n "$value" ] || die "$1 is not set in .env.local. $2"
  printf '%s' "$value"
}

# <value on stdin> | env_set NAME: write a key into .env.local without printing it.
env_set() {
  if [ "$DRY_RUN" = 1 ]; then
    cat >/dev/null
    echo "dry-run: would set $1 in .env.local"
    return 0
  fi
  # env.mjs writes .env.local in its working directory.
  (cd "$(dirname "$ENV_FILE")" && node "$ENV_TOOL" set "$1" >/dev/null) && echo "set $1 in .env.local"
}

# api read|write METHOD URL HEADER [JSON_BODY]
# The auth header goes to curl on stdin, so it never shows in `ps`.
# A write in dry-run mode prints what it would do and returns {}.
# On an HTTP error only the status and the API's message are printed.
api() {
  local kind=$1 method=$2 url=$3 header=$4 body=${5:-} out status
  if [ "$kind" = write ] && [ "$DRY_RUN" = 1 ]; then
    echo "dry-run: would $method $url" >&2
    echo '{}'
    return 0
  fi
  local args=(--silent --show-error -X "$method" --config - -w '\n%{http_code}')
  if [ -n "$body" ]; then
    args+=(-H 'Content-Type: application/json' --data-binary "$body")
  fi
  out=$(printf 'header = "%s"\n' "$header" | curl "${args[@]}" "$url") || die "$method $url failed to connect"
  status=${out##*$'\n'}
  out=${out%$'\n'*}
  if [ "$status" -ge 400 ] 2>/dev/null || [ -z "$status" ]; then
    die "$method $url returned HTTP $status: $(printf '%s' "$out" | jq -r '.message? // .error? // .errors?[0].message? // "no message"' 2>/dev/null || echo "unreadable body")"
  fi
  printf '%s' "$out"
}

# pending DESCRIPTION: record one thing a real run would create or change.
pending() {
  PENDING=$((PENDING + 1))
  echo "would $*"
}

# finish: the last line the setup done-check reads.
finish() {
  if [ "$DRY_RUN" = 1 ]; then
    if [ "$PENDING" = 0 ]; then echo "nothing to create"; else echo "dry-run: $PENDING change(s) pending"; fi
  else
    echo "done"
  fi
}
