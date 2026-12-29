#!/usr/bin/env bash
set -euo pipefail

# Git supplies destination refs here, not the future PR base. Only opt in
# for a single matching feature ref based on the local integration tip.
if read -r source sha dest old &&
  [[ "$source" == refs/heads/batch/v2/?* && "$dest" == "$source" ]] &&
  ! read -r extra &&
  [[ "$source" == "$(git symbolic-ref -q HEAD)" && "$sha" == "$(git rev-parse HEAD)" ]] &&
  git merge-base --is-ancestor refs/remotes/origin/integration/v2 HEAD 2>/dev/null; then
  echo "Integration feature push: using pre-commit checks. Full CI runs on promotion."
  exit 0
fi
pnpm check
