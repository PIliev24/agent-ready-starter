#!/usr/bin/env bash
# Checks the repo against the standards in AGENTS.md. CI runs it in the check job.
# Each failure prints one line; the exit code is the number of failures (capped at 1).
# Usage: bash scripts/audit-standards.sh
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

failures=0
fail() { echo "audit: FAIL $*"; failures=$((failures + 1)); }
pass() { echo "audit: ok   $*"; }

# Files git would commit: tracked plus untracked-but-not-ignored.
files() { git ls-files --cached --others --exclude-standard; }

# 1. Agent instructions
if [[ -s AGENTS.md ]]; then pass "AGENTS.md present"; else fail "AGENTS.md missing or empty"; fi
if grep -q "AGENTS.md" CLAUDE.md 2>/dev/null; then pass "CLAUDE.md points to AGENTS.md"; else fail "CLAUDE.md must point to AGENTS.md"; fi

# 2. Skills: one folder, two names
if [[ -L .agents/skills && "$(readlink .agents/skills)" == "../.claude/skills" ]]; then
  pass ".agents/skills links to .claude/skills"
else
  fail ".agents/skills must be a symlink to ../.claude/skills"
fi
for skill in setup infra merge-gate verify-deployment ops-triage; do
  if [[ -s .claude/skills/$skill/SKILL.md ]]; then
    grep -q "\`$skill\`" AGENTS.md || fail "AGENTS.md does not list the $skill skill"
  else
    fail ".claude/skills/$skill/SKILL.md missing"
  fi
done

# 3. Hooks: the stop hook, the bash guard, and their lefthook mirror
grep -q '"Stop"' .claude/settings.json 2>/dev/null && grep -q "check-on-stop.sh" .claude/settings.json \
  && pass "stop hook configured" || fail ".claude/settings.json needs the check-on-stop Stop hook"
grep -q "guard-bash.mjs" .claude/settings.json 2>/dev/null \
  && pass "bash guard configured" || fail ".claude/settings.json needs the guard-bash PreToolUse hook"
grep -q "no-push-to-main" lefthook.yml 2>/dev/null \
  && pass "lefthook blocks pushes to main" || fail "lefthook.yml needs the no-push-to-main pre-push job"

# 4. features.json in sync with src/features and the routes
if node -e 'JSON.parse(require("fs").readFileSync("features.json","utf8"))' 2>/dev/null; then
  if pnpm -s exec vitest run tests/architecture.test.ts >/dev/null 2>&1; then
    pass "features.json in sync"
  else
    fail "features.json out of sync: run pnpm exec vitest run tests/architecture.test.ts"
  fi
else
  fail "features.json is not valid JSON"
fi

# 5. No secrets in files git would commit
secret_pattern='(sk_live_[0-9A-Za-z]{10,}|sk_test_[0-9A-Za-z]{20,}|rk_live_[0-9A-Za-z]{10,}|whsec_[0-9A-Za-z]{20,}|re_[0-9A-Za-z]{8,}_[0-9A-Za-z]{8,}|ghp_[0-9A-Za-z]{30,}|github_pat_[0-9A-Za-z_]{30,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|sk-or-v1-[0-9a-f]{20,}|phx_[0-9A-Za-z]{20,}|postgres(ql)?://[^:/ ]+:[^@ ]{12,}@ep-(?!fake-|example-)[a-z0-9-]+)'
hits=$(files | grep -Ev '^(pnpm-lock\.yaml|scripts/audit-standards\.sh)$' \
  | while IFS= read -r f; do [[ -f "$f" ]] && printf '%s\0' "$f"; done \
  | SECRET_PATTERN=$secret_pattern xargs -0 perl -ne 'if (/$ENV{SECRET_PATTERN}/) { print "$ARGV\n"; close ARGV }' 2>/dev/null || true)
if [[ -z "$hits" ]]; then pass "no secrets in committed files"; else fail "possible secret in: $(echo "$hits" | tr '\n' ' ')"; fi
envs=$(files | grep -E '(^|/)\.env' | grep -v '^\.env\.example$' || true)
if [[ -z "$envs" ]]; then pass "no .env files committed"; else fail "commit only .env.example, not: $envs"; fi

# 6. Every variable the env schema reads is documented in .env.example
missing=""
for key in $(grep -oE '^  [A-Z][A-Z0-9_]+:' src/lib/env.ts | tr -d ' :'); do
  grep -qE "^#? ?$key=" .env.example || missing="$missing $key"
done
if [[ -z "$missing" ]]; then pass ".env.example covers src/lib/env.ts"; else fail ".env.example lacks:$missing"; fi

# 7. Pipeline: required checks, manual-only production, no Vercel Git deploys
for job in check e2e deploy; do
  grep -qE "^  $job:" .github/workflows/ci.yml 2>/dev/null || fail "ci.yml lacks the required job '$job'"
done
grep -q "scripts/audit-standards.sh" .github/workflows/ci.yml || fail "ci.yml must run scripts/audit-standards.sh"
if grep -qE '^\s+(push|pull_request|schedule):' .github/workflows/deploy.yml 2>/dev/null; then
  fail "deploy.yml must run only on workflow_dispatch"
else
  pass "production deploys only by manual dispatch"
fi
node -e 'process.exit(require("./vercel.json").git?.deploymentEnabled === false ? 0 : 1)' \
  && pass "Vercel Git deploys off" || fail "vercel.json must set git.deploymentEnabled to false"
[[ -s greptile.json ]] && pass "greptile.json present" || fail "greptile.json missing"

# 8. Database guard on every script that opens a database
for f in drizzle.config.ts scripts/*.ts; do
  [[ -f "$f" ]] || continue
  if grep -qE 'createDb\(|new (pg\.)?(Pool|Client)\(|migrate\(|dbCredentials' "$f" \
    && ! grep -q 'database-guard' "$f"; then
    fail "$f opens a database without scripts/database-guard.ts"
  fi
done

echo "audit: $failures failure(s)"
[[ $failures -eq 0 ]]
