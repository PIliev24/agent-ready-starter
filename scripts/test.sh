#!/usr/bin/env bash
# Runs vitest.
# Usage: pnpm test [vitest args]
#        pnpm test related <files>   (tests that import <files>, for pre-commit)
set -euo pipefail

if [[ ${1:-} == related ]]; then
  shift
  exec vitest related --run --passWithNoTests "$@"
fi
exec vitest run "$@"
