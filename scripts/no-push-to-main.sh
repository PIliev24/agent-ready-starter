#!/usr/bin/env bash
# pre-push: refuses a push that updates main. Git feeds one line per ref:
# <local ref> <local sha> <remote ref> <remote sha>
# The one exception is the first push that creates main on an empty remote
# (remote sha all zeros, local sha real), which bootstraps a new repo.
set -euo pipefail

refuse() {
  echo "Push a branch and open a PR. main only changes through merged PRs." >&2
  exit 1
}

while read -r _local sha remote remote_sha; do
  if [[ "$remote" != refs/heads/main ]]; then continue; fi
  if [[ "$remote_sha" =~ ^0+$ && ! "$sha" =~ ^0+$ ]]; then continue; fi
  refuse
done
exit 0
