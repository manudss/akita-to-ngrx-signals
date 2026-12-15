#!/usr/bin/env bash
# Qualify, stage beta, or publish stable from the four built packages from dist/packages/*. Safe by default.
set -euo pipefail
CHANNEL="${CHANNEL:?CHANNEL must be stable or beta}"
DRY_RUN="${DRY_RUN:-true}"
case "$CHANNEL" in stable) TAG=latest ;; beta) TAG=beta ;; *) echo "Invalid CHANNEL: $CHANNEL" >&2; exit 1 ;; esac
case "$DRY_RUN" in true|false) ;; *) echo 'DRY_RUN must be true or false' >&2; exit 1 ;; esac
if [[ "$DRY_RUN" == false && -z "${NODE_AUTH_TOKEN:-}" ]]; then
  echo 'NPM_TOKEN is missing; refusing to upload' >&2
  exit 1
fi

# Validate all manifests and cross-package ranges, then preflight every registry lookup.
# Uploads are sequential; npm has no atomic multi-package publish.
manifest=$(node tools/validate-release.cjs "$CHANNEL")
packages=()
while IFS=$'\t' read -r dir name version; do
  spec="$name@$version"
  if json=$(npm view --registry=https://registry.npmjs.org --json "$spec" version); then
    if ! node -e 'if (JSON.parse(process.argv[1]) !== process.argv[2]) process.exit(1)' "$json" "$version"; then
      echo "Unexpected npm response for $spec; refusing to upload" >&2
      exit 1
    fi
    echo "SKIP $spec: already published"
  elif node -e 'try { if (JSON.parse(process.argv[1]).error?.code === "E404") process.exit(0); } catch {} process.exit(1);' "$json"; then
    packages+=("$dir")
    echo "READY $spec (tag $TAG, dry-run=$DRY_RUN)"
  else
    echo "Could not verify $spec on npm; no package was uploaded" >&2
    exit 1
  fi
done <<< "$manifest"

args=(--registry=https://registry.npmjs.org --access public --tag "$TAG" --provenance)
[[ "$DRY_RUN" == true ]] && args+=(--dry-run)
case "$CHANNEL" in
  beta) command=(stage publish .) ;;
  stable) command=(publish) ;;
esac
for dir in "${packages[@]}"; do
  (cd "$dir" && npm "${command[@]}" "${args[@]}")
done
echo "Done: ${#packages[@]} package(s) processed (dry-run=$DRY_RUN)."
