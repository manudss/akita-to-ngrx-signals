#!/usr/bin/env bash
# Read the published surface, not the migration strings which intentionally recognize the old scope.
set -euo pipefail
cd "$(dirname "$0")/.."
for lockfile in yarn.lock docs/yarn.lock; do
  if grep -qi '@datorama/' "$lockfile"; then
    echo "Legacy package found in $lockfile" >&2
    exit 1
  fi
done
for package in akita ng-effects ng-entity-service ng-router-store; do
  archive="witness/tarballs/$package.tgz"
  tar -xOf "$archive" package/LICENSE | cmp LICENSE -
  tar -xOf "$archive" package/package.json | node -e '
    const m = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
    for (const kind of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies", "bundledDependencies", "bundleDependencies"]) {
      const v = m[kind] ?? {};
      const dependencies = Array.isArray(v) ? v : Object.keys(v);
      if (dependencies.some((name) => /@datorama\//i.test(name + " " + (v[name] ?? "")))) {
        throw new Error(`${m.name} declares a legacy dependency in ${kind}`);
      }
    }
    console.log(`${m.name}: license and dependency declarations verified`);
  '
done
