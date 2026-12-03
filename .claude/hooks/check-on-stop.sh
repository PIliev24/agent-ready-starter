#!/usr/bin/env bash
# Stop hook: exit 2 keeps the agent working until typecheck, lint and unit tests pass.
# lefthook.yml runs the same gates on commit and push for anyone not using Claude Code.
cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}" || exit 0
command -v pnpm >/dev/null || exit 0
[[ -d node_modules ]] || exit 0

# Nothing changed since the last commit: nothing to check.
if [[ -z "$(git status --porcelain 2>/dev/null)" ]]; then exit 0; fi

if ! out=$( { pnpm -s typecheck && pnpm -s lint && pnpm -s test; } 2>&1 ); then
  {
    echo "Checks failed. Fix these before finishing:"
    echo "$out" | tail -n 80
  } >&2
  exit 2
fi
