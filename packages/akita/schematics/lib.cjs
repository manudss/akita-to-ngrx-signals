'use strict';
const fs = require('fs');
const path = require('path');

// Shipped layout: <pkg>/migration/*. In the source repo: tools/migration/*.
function resolveMigrationDir() {
  for (const rel of ['../migration', '../../../tools/migration']) {
    const dir = path.resolve(__dirname, rel);
    if (fs.existsSync(path.join(dir, 'migrate-akita-imports.cjs'))) return dir;
  }
  throw new Error('@akita-to-ngrx-signals/core: migration helpers not found');
}
const migrationDir = resolveMigrationDir();
const { rewriteText, rewritePackageJson, loadNames } = require(path.join(migrationDir, 'migrate-akita-imports.cjs'));
const names = loadNames(path.join(migrationDir, 'package-names.json'));

const IGNORED = ['/node_modules/', '/dist/', '/.git/', '/.angular/', '/.nx/', '/coverage/', '/tmp/'];
const EXT = /\.(ts|tsx|js|jsx|mjs|cjs|mts|cts|json|html)$/;

function selfPackage() {
  for (const rel of ['../package.json', '../../../packages/akita/package.json']) {
    const f = path.resolve(__dirname, rel);
    if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  }
  return { version: '*', peerDependencies: {} };
}

function ensureDependency(tree, name, range, section = 'dependencies') {
  const file = '/package.json';
  if (!tree.exists(file)) return false;
  const json = JSON.parse(tree.read(file).toString('utf8'));
  const has = ['dependencies', 'devDependencies'].some((s) => json[s] && json[s][name]);
  if (has) return false;
  json[section] = json[section] || {};
  json[section][name] = range;
  json[section] = Object.fromEntries(Object.entries(json[section]).sort(([a], [b]) => a.localeCompare(b)));
  tree.overwrite(file, JSON.stringify(json, null, 2) + '\n');
  return true;
}

const DEVTOOLS = '@datorama/akita-ngdevtools';

/**
 * Akita devtools are replaced by the ngrx signal store (ngrx devtools / withDevtools), so the package,
 * its import and the simple setups (AkitaNgDevtools.forRoot(), akitaDevtools()) are removed.
 * Returns the new text and whether something is left that needs a manual look.
 */
function removeDevtools(text) {
  if (!text.includes('ngdevtools') && !text.includes('AkitaNgDevtools') && !text.includes('akitaDevtools')) return { text, removed: 0, leftover: false };
  let out = text;
  let removed = 0;
  const sub = (re, rep = '') => {
    out = out.replace(re, () => {
      removed++;
      return rep;
    });
  };
  sub(/^[ \t]*import\s[^;]*?from\s*['"]@datorama\/akita-ngdevtools['"];?[ \t]*\r?\n/gm);
  // environment.production ? [] : AkitaNgDevtools.forRoot()   (either order)
  sub(/[ \t]*[\w.!]+\s*\?\s*\[\s*\]\s*:\s*AkitaNgDevtools(?:\.forRoot\([^)]*\))?\s*,?[ \t]*\r?\n?/g);
  sub(/[ \t]*[\w.!]+\s*\?\s*AkitaNgDevtools(?:\.forRoot\([^)]*\))?\s*:\s*\[\s*\]\s*,?[ \t]*\r?\n?/g);
  sub(/[ \t]*AkitaNgDevtools(?:\.forRoot\([^)]*\))?\s*,?[ \t]*\r?\n?/g);
  sub(/^[ \t]*akitaDevtools\([^)]*\);?[ \t]*\r?\n/gm);
  sub(/[ \t]*akitaDevtools\([^)]*\)\s*,?[ \t]*\r?\n?/g);
  return { text: out, removed, leftover: /AkitaNgDevtools|akitaDevtools|akita-ngdevtools/.test(out) };
}

/** Adds or overwrites a dependency (an existing entry may carry the old Akita range). */
function setDependency(tree, name, range) {
  const file = '/package.json';
  if (!tree.exists(file)) return false;
  const json = JSON.parse(tree.read(file).toString('utf8'));
  const section = ['dependencies', 'devDependencies'].find((s) => json[s] && json[s][name]) || 'dependencies';
  if (json[section] && json[section][name] === range) return false;
  json[section] = json[section] || {};
  json[section][name] = range;
  json[section] = Object.fromEntries(Object.entries(json[section]).sort(([a], [b]) => a.localeCompare(b)));
  tree.overwrite(file, JSON.stringify(json, null, 2) + '\n');
  return true;
}

/** Rewrites every Akita reference under `root`. Returns the files changed and unknown @datorama/akita-* names. */
function migrateTree(tree, root = '/', distTag = 'latest') {
  const changed = [];
  const unknown = new Set();
  const devtoolsManual = [];
  const dir = tree.getDir(root);
  dir.visit((p) => {
    const norm = p.replace(/\\/g, '/');
    if (IGNORED.some((i) => norm.includes(i)) || !EXT.test(norm)) return;
    if (norm.endsWith('/package-names.json') || /\/(migrateImports|schematics)\.spec\.ts$/.test(norm) || norm.endsWith('package-lock.json')) return;
    const original = tree.read(p).toString('utf8');
    let text = original;
    let extra = 0;
    if (norm.endsWith('/package.json')) {
      const json = JSON.parse(text);
      for (const section of ['dependencies', 'devDependencies']) {
        if (json[section] && json[section][DEVTOOLS]) {
          delete json[section][DEVTOOLS];
          extra++;
        }
      }
      if (extra) text = JSON.stringify(json, null, 2) + '\n';
    } else {
      const d = removeDevtools(text);
      text = d.text;
      extra = d.removed;
      if (d.leftover) devtoolsManual.push(norm);
    }
    const res = norm.endsWith('/package.json') ? rewritePackageJson(text, names, distTag) : rewriteText(text, names);
    for (const m of res.text.matchAll(/@datorama\/akita[\w-]*/g)) {
      if (m[0] !== DEVTOOLS && !names.some((n) => n.from === m[0])) unknown.add(m[0]);
    }
    if ((res.count > 0 || extra > 0) && res.text !== original) {
      tree.overwrite(p, res.text);
      changed.push(norm);
    }
  });
  return { changed, unknown: [...unknown], devtoolsManual };
}

/** Akita's @StoreConfig decorator needs experimentalDecorators. Only touches a tsconfig it can parse. */
function ensureTsconfig(tree, context) {
  const file = '/tsconfig.json';
  if (!tree.exists(file)) return;
  const raw = tree.read(file).toString('utf8');
  let json;
  try {
    json = JSON.parse(raw.replace(/\/\*[\s\S]*?\*\/|(^|[^:"'])\/\/.*$/gm, '$1'));
  } catch {
    context.logger.warn('tsconfig.json has comments or custom syntax: make sure "experimentalDecorators": true is set.');
    return;
  }
  json.compilerOptions = json.compilerOptions || {};
  if (json.compilerOptions.experimentalDecorators !== true) {
    json.compilerOptions.experimentalDecorators = true;
    tree.overwrite(file, JSON.stringify(json, null, 2) + '\n');
    context.logger.info('tsconfig.json: set "experimentalDecorators": true');
  }
}

module.exports = { ensureDependency, setDependency, migrateTree, ensureTsconfig, selfPackage, names };
