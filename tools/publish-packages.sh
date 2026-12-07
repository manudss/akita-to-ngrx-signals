#!/usr/bin/env bash
# Publishes the built @akita-to-ngrx-signals/* packages from dist/packages/*.
#   CHANNEL=stable|beta   stable => dist-tag "latest", version must NOT be a prerelease
#                         beta   => dist-tag "beta",   version MUST be a prerelease (x.y.z-beta.n)
#   DRY_RUN=true|false    true => npm publish --dry-run (nothing is published)
# A version already on npm is skipped (never published twice). Needs NODE_AUTH_TOKEN unless DRY_RUN=true.
set -euo pipefail
CHANNEL="${CHANNEL:?CHANNEL must be stable or beta}"
DRY_RUN="${DRY_RUN:-true}"
case "$CHANNEL" in stable) TAG=latest ;; beta) TAG=beta ;; *) echo "bad CHANNEL: $CHANNEL" >&2; exit 1 ;; esac

# 1. Validate every version before publishing anything (all or nothing).
for dir in dist/packages/akita dist/packages/ng-effects dist/packages/ng-entity-service dist/packages/ng-router-store; do
  name=$(node -p "require('./$dir/package.json').name")
  version=$(node -p "require('./$dir/package.json').version")
  case "$name" in @akita-to-ngrx-signals/*) ;; *) echo "unexpected package name $name" >&2; exit 1 ;; esac
  if [ "$CHANNEL" = stable ] && [[ "$version" == *-* ]]; then echo "$name@$version is a prerelease: not allowed on the stable channel" >&2; exit 1; fi
  if [ "$CHANNEL" = beta ] && [[ "$version" != *-beta.* ]]; then echo "$name@$version is not x.y.z-beta.n: not allowed on the beta channel" >&2; exit 1; fi
done

# 2. Publish what is not on npm yet.
published=0
for dir in dist/packages/akita dist/packages/ng-effects dist/packages/ng-entity-service dist/packages/ng-router-store; do
  name=$(node -p "require('./$dir/package.json').name")
  version=$(node -p "require('./$dir/package.json').version")
  if npm view "$name@$version" version >/dev/null 2>&1; then
    echo "SKIP $name@$version: already published"
    continue
  fi
  args=(--access public --tag "$TAG" --provenance)
  [ "$DRY_RUN" = true ] && args+=(--dry-run)
  echo "PUBLISH $name@$version (tag $TAG, dry-run=$DRY_RUN)"
  (cd "$dir" && npm publish "${args[@]}")
  published=$((published + 1))
done
echo "Done: $published package(s) processed."
