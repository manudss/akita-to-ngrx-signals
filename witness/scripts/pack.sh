#!/usr/bin/env bash
# Packs the 4 built @akita-to-ngrx-signals/* packages (run `yarn build:all` at the repo root first)
# into witness/tarballs, exactly as they would be published.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf tarballs && mkdir tarballs
for p in akita ng-effects ng-entity-service ng-router-store; do
  (cd "../dist/packages/$p" && yarn pack --filename "$OLDPWD/tarballs/$p.tgz" >/dev/null)
done
ls -la tarballs
