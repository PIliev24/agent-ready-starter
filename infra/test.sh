#!/usr/bin/env bash
# Offline checks for infra/. Creates nothing anywhere; `terraform init` only
# downloads providers.
#   1. terraform fmt -check over every root
#   2. init -backend=false, validate and test (mocked providers) per module and the live root
#   3. shellcheck and the stubbed behavior tests for infra/scripts
set -euo pipefail
cd "$(dirname "$0")"

export TF_PLUGIN_CACHE_DIR="${TF_PLUGIN_CACHE_DIR:-$HOME/.terraform.d/plugin-cache}"
export TF_IN_AUTOMATION=1
mkdir -p "$TF_PLUGIN_CACHE_DIR"
failed=""

step() {
  local name=$1 log
  shift
  if log=$("$@" 2>&1); then
    echo "pass  $name"
  else
    echo "FAIL  $name"
    printf '%s\n' "$log" | tail -40
    failed="$failed $name"
  fi
}

step "fmt" terraform fmt -check -recursive -diff terraform

for dir in terraform/modules/* terraform/live; do
  step "init $dir" terraform -chdir="$dir" init -backend=false -input=false -no-color
  step "validate $dir" terraform -chdir="$dir" validate -no-color
  step "test $dir" terraform -chdir="$dir" test -no-color
done

if command -v shellcheck >/dev/null 2>&1; then
  step "shellcheck" bash -c 'cd scripts && shellcheck -x *.sh test/run.sh test/curl'
else
  echo "skip  shellcheck (not installed)"
fi
step "scripts" bash scripts/test/run.sh

if [ -n "$failed" ]; then
  echo "failed:$failed"
  exit 1
fi
echo "all infra checks passed"
