#!/usr/bin/env bash
# Tests the setup helper scripts in a temp folder. Run: bash .claude/skills/setup/scripts/test.sh
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
fails=0

expect() { # expect <name> <exit code> <output pattern> -- command...
  local name="$1" code="$2" pattern="$3"
  shift 4
  local out status=0
  out="$("$@" 2>&1)" || status=$?
  if [[ "$status" != "$code" ]] || ! grep -qE -- "$pattern" <<<"$out"; then
    echo "FAIL $name (exit $status)"
    sed 's/^/  /' <<<"$out"
    fails=$((fails + 1))
  else
    echo "ok   $name"
  fi
}

# state.mjs
cp "$root/setup-state.schema.json" .
cp "$root/setup-state.example.json" setup-state.json
state() { node "$here/state.mjs" "$@"; }
expect "example passes check" 0 "ok$" -- state check
expect "next is first unfinished step" 0 "^infra in_progress$" -- state next
expect "mark writes outputs" 0 "^infra done$" -- state mark infra done neonProject=tally
expect "next moves on" 0 "^services pending$" -- state next
expect "mark refuses unknown step" 2 "unknown step" -- state mark deploy done
expect "mark refuses unknown status" 2 "unknown status" -- state mark infra finished
expect "mark refuses a secret" 1 "shaped like a secret" -- state mark infra done url=postgres://u:p4ss@host/db
expect "refused secret was not written" 1 "" -- grep -q p4ss setup-state.json
echo '{"version":1,"template":"a/b","steps":{"repo":{"status":"done"}}}' >bad.json
expect "check names a missing field" 1 "updatedAt: required" -- env SETUP_STATE=bad.json node "$here/state.mjs" check
echo '{"version":1,"template":"a/b","answers":{"product":"p","audience":"a","glossary":[],"firstIssues":["x"],"brand":{"voice":"v","locale":"en","fonts":{"display":"d","body":"b"},"colors":{"primary":"#000000"}}},"steps":{}}' >partial.json
expect "check wants every interview answer" 1 "glossary: needs at least 1" -- env SETUP_STATE=partial.json node "$here/state.mjs" check
expect "check wants the base colors" 1 "colors.background: required" -- env SETUP_STATE=partial.json node "$here/state.mjs" check
echo '{"version":1,"template":"a/b","steps":{}}' >fresh.json
expect "empty steps start at prereqs" 0 "^prereqs pending$" -- env SETUP_STATE=fresh.json node "$here/state.mjs" next

# env.mjs
printf '# comment\nA_KEY=\nB_KEY=\nC_KEY=\n' >.env.example
printf 'A_KEY=one\n' >.env.local
envjs() { node "$here/env.mjs" "$@"; }
expect "missing lists empty keys" 1 "^B_KEY" -- envjs missing
printf 'two words' | envjs set B_KEY >/dev/null
printf "it's" | envjs set C_KEY >/dev/null
expect "set quotes spaces" 0 "^B_KEY='two words'$" -- cat .env.local
expect "set keeps an apostrophe" 0 "^C_KEY=\"it's\"$" -- cat .env.local
expect "missing passes when all set" 0 "^$" -- envjs missing
expect "set never prints the value" 0 "^set A_KEY$" -- sh -c "printf new | node '$here/env.mjs' set A_KEY"
expect "set replaced in place" 0 "^A_KEY=new$" -- head -1 .env.local
expect "file is owner-only" 0 "^-rw-------" -- ls -l .env.local
expect "set refuses empty" 2 "empty value" -- sh -c "printf '' | node '$here/env.mjs' set D_KEY"
mkdir bin
printf '#!/bin/sh\necho "$@" >>"%s/calls"\ncat >>"%s/stdin"\n' "$tmp" "$tmp" >bin/gh
chmod +x bin/gh
expect "push pipes the value on stdin" 0 "pushed A_KEY to gh-secret" -- env PATH="$tmp/bin:$PATH" node "$here/env.mjs" push gh-secret A_KEY -- --repo o/r
expect "push passed the right args" 0 "^secret set A_KEY --repo o/r$" -- cat calls
expect "push sent the value" 0 "^new$" -- cat stdin
expect "push reports a missing key" 1 "missing Z_KEY" -- env PATH="$tmp/bin:$PATH" node "$here/env.mjs" push gh-var Z_KEY
printf '#!/bin/sh\necho "vercel $*" >>"%s/calls"\n' "$tmp" >bin/vercel
chmod +x bin/vercel
expect "push to vercel" 0 "pushed A_KEY to vercel:preview" -- env PATH="$tmp/bin:$PATH" node "$here/env.mjs" push vercel:preview A_KEY
expect "vercel got the env flags" 0 "^vercel env add A_KEY --environment preview --force$" -- tail -1 calls
expect "exec passes keys to the command only" 0 "^got new$" -- node "$here/env.mjs" exec A_KEY -- sh -c 'echo "got $A_KEY"'
expect "exec refuses a missing key" 1 "missing in .env.local: Z_KEY" -- node "$here/env.mjs" exec Z_KEY -- true
expect "exec returns the command's exit code" 3 "" -- node "$here/env.mjs" exec A_KEY -- sh -c 'exit 3'

# check-costs.mjs
cat >costs.md <<'MD'
# Costs

## Team tools

| Service | Free tier | First paid step | Last checked |
| --- | --- | --- | --- |
| GitHub | Unlimited private repos | Team $4/user | 2026-11-30 |
| Linear | 250 issues | Basic $10/user | 2026-06-01 |

## Per project

| Service | Free tier | Last checked |
|---|---|---|
| Neon | 0.5 GB | 2026-12-01 |
| Sentry | 5k errors | |
MD
costs() { node "$here/check-costs.mjs" costs.md --today 2026-12-03 "$@"; }
expect "flags a row older than 90 days" 1 "STALE Team tools / Linear: last checked 2026-06-01, 185 days ago" -- costs
expect "flags an undated row" 1 "STALE Per project / Sentry: no last-checked date" -- costs
expect "keeps fresh rows quiet" 1 "3 dated rows, 2 older" -- costs
expect "custom window" 1 "3 dated rows, 1 older than 200 days" -- costs --days 200
printf '# Costs\n\nNothing yet.\n' >empty.md
expect "no dated rows is an error" 2 "no table rows" -- node "$here/check-costs.mjs" empty.md

if ((fails)); then
  echo "$fails failed"
  exit 1
fi
echo "all passed"
