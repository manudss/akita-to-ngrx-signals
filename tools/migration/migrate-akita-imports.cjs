#!/usr/bin/env node
/**
 * Rewrites every reference to the original Akita packages so that a project switches to this
 * library by changing nothing else: TS/JS imports, require(), dynamic import(), jest/tsconfig
 * path maps and package.json dependencies.
 *
 * Usage: node migrate-akita-imports.cjs [dir ...] [--dry-run] [--names file.json]
 *        node migrate-akita-imports.cjs [dir ...] --alias [--package-manager npm|yarn|pnpm] [--dry-run]
 * Names come from package-names.json (next to this script), the only place that holds them.
 *
 * --alias keeps every `@datorama/akita*` import and only edits package.json: the old names become npm
 * aliases of the new packages (`"@datorama/akita": "npm:@akita-to-ngrx-signals/core@^x"`) and the
 * package manager is told to use the alias for nested dependencies too (npm `overrides`, yarn
 * `resolutions`, pnpm `pnpm.overrides`), so third-party packages that import `@datorama/akita` use this library.
 */
const fs = require('fs');
const path = require('path');

const IGNORED_FILES = new Set(['package-names.json', 'migrateImports.spec.ts', 'schematics.spec.ts']);
const IGNORED_DIRS = new Set(['node_modules', 'dist', '.git', '.nx', '.angular', 'coverage', 'tmp']);
const SOURCE_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts', '.json', '.md', '.mdx', '.html']);

function loadNames(file) {
  const cfg = JSON.parse(fs.readFileSync(file || path.join(__dirname, 'package-names.json'), 'utf8'));
  return cfg.packages.map(({ from, to }) => ({ from, to }));
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

/** Rewrites a file's text. Longest names first so akita-ng-* is not caught by the akita rule. */
function rewriteText(text, names) {
  const sorted = [...names].sort((a, b) => b.from.length - a.from.length);
  let count = 0;
  let out = text;
  for (const { from, to } of sorted) {
    // the name must be followed by a quote or a subpath, never by more name characters
    const re = new RegExp(`(['"\`])${escapeRe(from)}(?=(['"\`]|/))`, 'g');
    out = out.replace(re, (_m, q) => {
      count++;
      return `${q}${to}`;
    });
  }
  return { text: out, count };
}

/** Rename legacy package.json dependency keys and use the selected release channel. */
function rewritePackageJson(text, names, distTag = 'latest') {
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    return rewriteText(text, names);
  }
  let count = 0;
  for (const section of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
    if (!json[section]) continue;
    for (const { from, to } of names) {
      if (from in json[section]) {
        // the old Akita range (e.g. ^7) means nothing for the new package
        if (!(to in json[section])) json[section][to] = distTag;
        delete json[section][from];
        count++;
      }
    }
  }
  const indent = /^\{\n(\s+)/.exec(text)?.[1] || '  ';
  return { text: count ? JSON.stringify(json, null, indent) + (text.endsWith('\n') ? '\n' : '') : text, count };
}

const ALIAS_SECTIONS = ['dependencies', 'devDependencies', 'optionalDependencies'];

/**
 * Which package manager installs the project: its lockfile first, then the `packageManager` field,
 * then the Angular CLI setting. Yarn 2+ ("berry") is told apart by .yarnrc.yml or `packageManager`.
 * `exists(file)` checks a file next to package.json.
 */
function detectPackageManager(exists, packageJson = {}, cliPackageManager) {
  const declared = typeof packageJson.packageManager === 'string' ? packageJson.packageManager : '';
  const berry = exists('.yarnrc.yml') || /^yarn@(?!1\.)\d/.test(declared);
  if (exists('pnpm-lock.yaml')) return 'pnpm';
  if (exists('yarn.lock')) return berry ? 'yarn-berry' : 'yarn';
  if (exists('package-lock.json') || exists('npm-shrinkwrap.json')) return 'npm';
  const name = declared.split('@')[0] || cliPackageManager;
  if (name === 'pnpm') return 'pnpm';
  if (name === 'yarn') return berry ? 'yarn-berry' : 'yarn';
  return 'npm';
}

/** The core package is the one whose old name is the shortest (`@datorama/akita`). */
function coreName(names) {
  return [...names].sort((a, b) => a.from.length - b.from.length)[0];
}

function sortKeys(obj) {
  return Object.fromEntries(Object.entries(obj).sort(([a], [b]) => a.localeCompare(b)));
}

/**
 * Alias mode for one package.json: each declared `@datorama/akita*` dependency becomes
 * `npm:<new name>@<range>` (the core one is added when missing in the root package.json; the core is
 * also installed under its new name when a plugin package is aliased), and,
 * in the root package.json, nested dependencies are forced to the alias for `packageManager`:
 *   npm: overrides { "@datorama/akita": "$@datorama/akita" }
 *   yarn 1: resolutions { "<any depth glob>/@datorama/akita": "npm:..." }; yarn 2+: resolutions { "@datorama/akita": "npm:..." }
 *   pnpm: pnpm.overrides { "@datorama/akita": "npm:..." } and pnpm.peerDependencyRules.allowedVersions for the core
 * Imports are not touched. peerDependencies are left as they are.
 */
function aliasPackageJson(text, names, { packageManager = 'npm', coreRange = 'latest', companionRange = 'latest', root = true } = {}) {
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    return { text, count: 0, aliased: [] };
  }
  const core = coreName(names);
  const specOf = (n) => `npm:${n.to}@${n === core ? coreRange : companionRange}`;
  const aliased = [];
  let count = 0;
  const set = (obj, key, value) => {
    if (obj[key] === value) return false;
    obj[key] = value;
    count++;
    return true;
  };
  for (const n of names) {
    const section = ALIAS_SECTIONS.find((s) => json[s] && n.from in json[s]);
    if (!section && !(root && n === core)) continue;
    const target = section || 'dependencies';
    json[target] = json[target] || {};
    if (set(json[target], n.from, specOf(n)) && !section) json[target] = sortKeys(json[target]);
    aliased.push(n);
  }
  // the plugin packages import the core by its new name (peer dependency): install it with the same range,
  // so that both names resolve to the same version (TypeScript then merges the two copies' types)
  const coreSection = ALIAS_SECTIONS.find((s) => json[s] && core.to in json[s]);
  if (root && (coreSection || aliased.some((n) => n !== core))) {
    const target = coreSection || 'dependencies';
    if (set(json[target], core.to, coreRange) && !coreSection) json[target] = sortKeys(json[target]);
  }
  if (root) {
    for (const n of aliased) {
      if (packageManager === 'pnpm') {
        json.pnpm = json.pnpm || {};
        json.pnpm.overrides = json.pnpm.overrides || {};
        set(json.pnpm.overrides, n.from, specOf(n));
        if (n === core) {
          // third-party packages often declare `@datorama/akita: ^7` as a peer
          const rules = (json.pnpm.peerDependencyRules = json.pnpm.peerDependencyRules || {});
          rules.allowedVersions = rules.allowedVersions || {};
          set(rules.allowedVersions, n.from, coreRange);
        }
      } else if (packageManager === 'yarn' || packageManager === 'yarn-berry') {
        json.resolutions = json.resolutions || {};
        set(json.resolutions, packageManager === 'yarn' ? `**/${n.from}` : n.from, specOf(n));
      } else {
        json.overrides = json.overrides || {};
        set(json.overrides, n.from, `$${n.from}`);
      }
    }
  }
  const indent = /^\{\n(\s+)/.exec(text)?.[1] || '  ';
  return { text: count ? JSON.stringify(json, null, indent) + (text.endsWith('\n') ? '\n' : '') : text, count, aliased };
}

/** Version of the package that ships this script (alias mode targets it). */
function selfVersion() {
  for (const rel of ['../package.json', '../../packages/akita/package.json']) {
    const file = path.resolve(__dirname, rel);
    if (fs.existsSync(file)) {
      const json = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (json.name === '@akita-to-ngrx-signals/core' && json.version) return json.version;
    }
  }
  return undefined;
}

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) yield* walk(path.join(dir, entry.name));
    } else if (SOURCE_EXT.has(path.extname(entry.name)) && !IGNORED_FILES.has(entry.name)) {
      yield path.join(dir, entry.name);
    }
  }
}

function migrate(roots, { names, dryRun = false } = {}) {
  const n = names || loadNames();
  const changed = [];
  const unknown = new Set();
  for (const root of roots) {
    const files = fs.statSync(root).isDirectory() ? walk(root) : [root];
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      const base = path.basename(file);
      const res = base === 'package.json' ? rewritePackageJson(text, n) : rewriteText(text, n);
      for (const m of text.matchAll(/@datorama\/akita[\w-]*/g)) {
        if (!n.some((x) => x.from === m[0])) unknown.add(m[0]);
      }
      if (res.count > 0 && res.text !== text) {
        changed.push({ file, count: res.count });
        if (!dryRun) fs.writeFileSync(file, res.text);
      }
    }
  }
  return { changed, unknown: [...unknown] };
}

/**
 * Alias mode: only package.json files change. The package.json of each root gets the overrides for
 * its package manager; nested package.json files that declare `@datorama/akita*` only get the aliases.
 */
function alias(roots, { names, dryRun = false, packageManager, version = selfVersion() } = {}) {
  const n = names || loadNames();
  // The plugin packages are released with their own versions (ng-effects does not follow the core version)
  // and this script cannot know them: they get the release tag, resolved at install time and then pinned by the lockfile.
  const distTag = version && version.includes('-beta.') ? 'beta' : 'latest';
  const changed = [];
  for (const root of roots) {
    const isDir = fs.statSync(root).isDirectory();
    const rootDir = isDir ? root : path.dirname(root);
    for (const file of isDir ? walk(root) : [root]) {
      if (path.basename(file) !== 'package.json') continue;
      const isRoot = path.resolve(path.dirname(file)) === path.resolve(rootDir);
      const text = fs.readFileSync(file, 'utf8');
      let pm = 'npm';
      if (isRoot) {
        let json = {};
        try {
          json = JSON.parse(text);
        } catch {}
        const detected = detectPackageManager((f) => fs.existsSync(path.join(rootDir, f)), json);
        pm = !packageManager ? detected : packageManager === 'yarn' && detected === 'yarn-berry' ? detected : packageManager;
      }
      const res = aliasPackageJson(text, n, { packageManager: pm, coreRange: version ? `^${version}` : distTag, companionRange: distTag, root: isRoot });
      if (res.count > 0 && res.text !== text) {
        changed.push({ file, count: res.count, packageManager: isRoot ? pm : undefined });
        if (!dryRun) fs.writeFileSync(file, res.text);
      }
    }
  }
  return { changed };
}

module.exports = { migrate, alias, rewriteText, rewritePackageJson, aliasPackageJson, detectPackageManager, loadNames };

if (require.main === module) {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const namesIdx = args.indexOf('--names');
  const namesFile = namesIdx >= 0 ? args[namesIdx + 1] : undefined;
  const pmIdx = args.indexOf('--package-manager');
  const packageManager = pmIdx >= 0 ? args[pmIdx + 1] : undefined;
  if (pmIdx >= 0 && !['npm', 'yarn', 'pnpm'].includes(packageManager)) {
    console.error(`--package-manager must be followed by npm, yarn or pnpm (got ${packageManager === undefined ? 'nothing' : packageManager})`);
    process.exit(1);
  }
  const valueIdx = [namesIdx, pmIdx].filter((i) => i >= 0).map((i) => i + 1);
  const roots = args.filter((a, i) => !a.startsWith('--') && !valueIdx.includes(i));
  if (args.includes('--alias')) {
    const res = alias(roots.length ? roots : ['.'], { names: loadNames(namesFile), dryRun, packageManager });
    for (const c of res.changed) console.log(`${dryRun ? 'would alias' : 'aliased'} ${c.file}${c.packageManager ? ` (${c.packageManager})` : ''}`);
    console.log(`${res.changed.length} package.json file(s) ${dryRun ? 'to update' : 'updated'}; @datorama/akita* imports are kept.`);
    if (!dryRun && res.changed.length) console.log('Now run your package manager install (npm/yarn/pnpm) to fetch the aliased packages.');
    process.exit(0);
  }
  const { changed, unknown } = migrate(roots.length ? roots : ['.'], { names: loadNames(namesFile), dryRun });
  for (const c of changed) console.log(`${dryRun ? 'would update' : 'updated'} ${c.file} (${c.count})`);
  console.log(`${changed.length} file(s) ${dryRun ? 'to update' : 'updated'}.`);
  if (unknown.length) console.warn(`Not migrated (no replacement available): ${unknown.join(', ')}`);
  if (!dryRun && changed.length) console.log('Now run your package manager install (npm/yarn/pnpm) to fetch the new packages.');
}
