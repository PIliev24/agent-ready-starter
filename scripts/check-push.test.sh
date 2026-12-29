#!/usr/bin/env bash
# Exercise Git's pre-push records without contacting a remote or running pnpm.
set -euo pipefail
cd "$(dirname "$0")/.."
feature=refs/heads/batch/v2/example
git() {
  case "$1" in
    symbolic-ref) echo "$feature" ;;
    rev-parse) echo abc ;;
    merge-base) test "$base" = present ;;
    *) return 1 ;;
  esac
}
export -f git
export feature base=present
pnpm() { echo "full $*"; }
export -f pnpm
check() {
  local result
  result=$(bash scripts/check-push.sh <<< "$2")
  [[ "$result" == "$1"* ]] || { echo "Unexpected gate for $2: $result"; exit 1; }
}
single="$feature abc $feature def"
check Integration "$single"
check "full check" "$feature abc refs/heads/dev def"
check "full check" "$feature abc refs/heads/main def"
check "full check" "$feature old $feature def"
check "full check" "$single"$'\n'"$single"
check "full check" ""
base=missing
check "full check" "$single"
