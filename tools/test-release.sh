#!/usr/bin/env bash
# Exercise registry preflight without ever talking to npm or uploading a package.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/bin" "$tmp/tools"
cp "$root/tools/publish-packages.sh" "$root/tools/validate-release.cjs" "$tmp/tools/"
ln -s "$root/node_modules" "$tmp/node_modules"
export PATH="$tmp/bin:$PATH" TEST_LOG="$tmp/log" CHANNEL=beta DRY_RUN=true
unset NODE_AUTH_TOKEN
cd "$tmp"
for folder in akita ng-effects ng-entity-service ng-router-store; do
  mkdir -p "dist/packages/$folder"
  pkg="$folder"
  [[ "$folder" != akita ]] || pkg=core
  printf '{"name":"@akita-to-ngrx-signals/%s","version":"9.0.0-beta.1","peerDependencies":{"@akita-to-ngrx-signals/core":"^9.0.0-beta.1"}}\n' "$pkg" > "dist/packages/$folder/package.json"
done
cat > bin/npm <<'MOCK'
#!/usr/bin/env bash
set -eu
case "$1" in
  view)
    echo VIEW >> "$TEST_LOG"
    case "$4" in
      */core@9.0.0-beta.1) if [[ "${MISSING_CORE:-false}" == true ]]; then printf '{"error":{"code":"E404"}}\n'; exit 1; else printf '"9.0.0-beta.1"\n'; fi;;
      */ng-router-store@*) printf '{"error":{"code":"%s"}}\n' "${LAST_ERROR:-E404}"; exit 1;;
      *) printf '{"error":{"code":"E404"}}\n'; exit 1;;
    esac;;
  stage)
    [[ "$2 $3" == 'publish .' && " $* " == *' --dry-run '* && " $* " == *' --tag beta '* ]] || exit 1
    printf 'STAGE_DRY_RUN %s\n' "${PWD##*/}" >> "$TEST_LOG";;
  publish)
    [[ " $* " == *' --dry-run '* && " $* " == *' --tag latest '* ]] || exit 1
    printf 'PUBLISH_DRY_RUN %s\n' "${PWD##*/}" >> "$TEST_LOG";;
  *) exit 1;;
esac
MOCK
chmod +x bin/npm

: > "$TEST_LOG"
! LAST_ERROR=EAI_AGAIN tools/publish-packages.sh || exit 1
[[ $(grep -c '^VIEW$' "$TEST_LOG") == 4 ]]
! grep -q '^DRY_RUN$' "$TEST_LOG" || exit 1

: > "$TEST_LOG"
tools/publish-packages.sh
[[ $(grep -c '^VIEW$' "$TEST_LOG") == 4 && $(grep -c '^STAGE_DRY_RUN ' "$TEST_LOG") == 3 ]]

: > "$TEST_LOG"
MISSING_CORE=true tools/publish-packages.sh
[[ $(grep -c '^VIEW$' "$TEST_LOG") == 4 ]]
diff -u <(printf 'STAGE_DRY_RUN %s\n' akita ng-effects ng-entity-service ng-router-store) <(grep '^STAGE_DRY_RUN ' "$TEST_LOG")

: > "$TEST_LOG"
! DRY_RUN=false tools/publish-packages.sh || exit 1
[[ ! -s "$TEST_LOG" ]]

sed -i 's/\^9\.0\.0-beta\.1/^8.0.0/' dist/packages/ng-effects/package.json
! tools/publish-packages.sh || exit 1
[[ ! -s "$TEST_LOG" ]]
sed -i 's/9\.0\.0-beta\.1/9.0.0/g' dist/packages/*/package.json
sed -i 's/\^8\.0\.0/^9.0.0/' dist/packages/ng-effects/package.json
CHANNEL=stable tools/publish-packages.sh
diff -u <(printf 'PUBLISH_DRY_RUN %s\n' akita ng-effects ng-entity-service ng-router-store) <(grep '^PUBLISH_DRY_RUN ' "$TEST_LOG")
echo 'Release preflight checks passed (mock registry).'
