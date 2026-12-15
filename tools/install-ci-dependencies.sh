#!/usr/bin/env bash
# Yarn may crash during extraction on a GitHub-hosted runner. Retry that error only.
set -euo pipefail
if yarn install "$@"; then
  exit 0
else
  status=$?
fi
if [[ "$status" == 135 ]]; then
  echo 'Yarn received SIGBUS; retrying once.' >&2
  yarn install "$@"
else
  exit "$status"
fi
