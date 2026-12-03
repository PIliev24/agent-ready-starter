#!/usr/bin/env bash
# Checks that Greptile reviews this repo and hands the founder the one step
# an agent cannot do. Greptile has no API that enables a repo: its
# `greptile onboard` wizard does it, needs a human at a terminal, and refuses
# to run inside an agent. This script only reads state, so --dry-run and a
# real run behave the same.
#
#   infra/scripts/greptile.sh [--dry-run]
#
# Key: none. Greptile signs in through the browser (`greptile login`).
source "$(dirname "$0")/lib.sh"

case "${1:-}" in
  --dry-run) DRY_RUN=1 ;;
  -h | --help) usage; exit 0 ;;
  "") ;;
  *) die "unknown argument: $1" ;;
esac

if ! command -v greptile >/dev/null 2>&1; then
  pending "install the Greptile CLI:  ! npm i -g greptile@latest"
  finish
  exit 0
fi

version=$(greptile --version 2>/dev/null | grep -Eo '[0-9]+\.[0-9]+\.[0-9]+' | head -1)
if [ "$(printf '%s\n3.2.0\n' "${version:-0.0.0}" | sort -V | head -1)" != 3.2.0 ]; then
  pending "upgrade the Greptile CLI to 3.2.0 or later (found ${version:-unknown}):  ! npm i -g greptile@latest"
  finish
  exit 0
fi

if [ -n "${GREPTILE_API_KEY:-}" ]; then
  echo "GREPTILE_API_KEY is set in this shell. It overrides browser sign-in and breaks onboarding: unset it."
fi

if greptile whoami 2>&1 | grep -q 'Not signed in'; then
  pending "sign in:  ! greptile login"
  finish
  exit 0
fi

# Without a terminal, `greptile onboard` prints its status instead of opening the wizard.
status=$(cd "$ROOT" && greptile onboard </dev/null 2>&1 | cat)
case $status in
  *"onboarding: complete"*) echo "Greptile is set up for this repo" ;;
  *)
    pending "enable this repo: the founder runs \`cd $ROOT && greptile onboard\` in their own terminal and selects it"
    ;;
esac
finish
