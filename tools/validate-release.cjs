'use strict';
const fs = require('node:fs');
const semver = require('semver');

const channel = process.argv[2];
const scope = '@akita-to-ngrx-signals/';
const folders = { akita: 'core', 'ng-effects': 'ng-effects', 'ng-entity-service': 'ng-entity-service', 'ng-router-store': 'ng-router-store' };
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
if (!['beta', 'stable'].includes(channel)) fail('Expected the beta or stable release channel');
const entries = Object.entries(folders).map(([folder, name]) => {
  const dir = `dist/packages/${folder}`;
  const pkg = JSON.parse(fs.readFileSync(`${dir}/package.json`, 'utf8'));
  if (pkg.name !== scope + name) fail(`Expected ${scope + name} in ${dir}, found ${pkg.name}`);
  const valid = channel === 'beta' ? /^\d+\.\d+\.\d+-beta\.(0|[1-9]\d*)$/ : /^\d+\.\d+\.\d+$/;
  if (!valid.test(pkg.version) || semver.valid(pkg.version) !== pkg.version) fail(`${pkg.name}@${pkg.version} is not a valid ${channel} version`);
  return { dir, pkg };
});
const targets = new Map(entries.map(({ pkg }) => [pkg.name, pkg.version]));
for (const { pkg } of entries) {
  if (pkg.name !== `${scope}core` && !pkg.peerDependencies?.[`${scope}core`]) fail(`${pkg.name} is missing its core peer dependency`);
  for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
    for (const [dep, range] of Object.entries(pkg[field] ?? {})) {
      if (dep.startsWith(scope) && (!targets.has(dep) || !semver.satisfies(targets.get(dep), range))) {
        fail(`${pkg.name}: ${field} ${dep}@${range} does not accept the built version (${targets.get(dep) ?? 'missing'})`);
      }
    }
  }
}
for (const { dir, pkg } of entries) console.log(`${dir}\t${pkg.name}\t${pkg.version}`);
