#!/usr/bin/env node
/**
 * Rewrites every reference to the original Akita packages so that a project switches to this
 * library by changing nothing else: TS/JS imports, require(), dynamic import(), jest/tsconfig
 * path maps and package.json dependencies.
 *
 * Usage: node migrate-akita-imports.cjs [dir ...] [--dry-run] [--names file.json]
 * Names come from package-names.json (next to this script), the only place that holds them.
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

module.exports = { migrate, rewriteText, rewritePackageJson, loadNames };

if (require.main === module) {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const namesIdx = args.indexOf('--names');
  const namesFile = namesIdx >= 0 ? args[namesIdx + 1] : undefined;
  const roots = args.filter((a, i) => !a.startsWith('--') && (namesIdx < 0 || i !== namesIdx + 1));
  const { changed, unknown } = migrate(roots.length ? roots : ['.'], { names: loadNames(namesFile), dryRun });
  for (const c of changed) console.log(`${dryRun ? 'would update' : 'updated'} ${c.file} (${c.count})`);
  console.log(`${changed.length} file(s) ${dryRun ? 'to update' : 'updated'}.`);
  if (unknown.length) console.warn(`Not migrated (no replacement available): ${unknown.join(', ')}`);
  if (!dryRun && changed.length) console.log('Now run your package manager install (npm/yarn/pnpm) to fetch the new packages.');
}
