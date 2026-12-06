#!/usr/bin/env node
/** Applies tools/migration/package-names.json to the workspace: package.json names, peer deps, tsconfig path aliases. */
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../..');
const { packages } = JSON.parse(fs.readFileSync(path.join(__dirname, 'package-names.json'), 'utf8'));
const writeJson = (f, j) => fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n');
// current name of each package (it may already have been renamed once)
const current = (p) => JSON.parse(fs.readFileSync(path.join(root, p.dir, 'package.json'), 'utf8')).name;
const renames = packages.map((p) => ({ ...p, now: current(p) }));
for (const p of renames) {
  const file = path.join(root, p.dir, 'package.json');
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  json.name = p.to;
  if (json.peerDependencies) {
    for (const q of renames) {
      if (q.now in json.peerDependencies) {
        json.peerDependencies[q.to] = json.peerDependencies[q.now];
        if (q.now !== q.to) delete json.peerDependencies[q.now];
      }
    }
  }
  writeJson(file, json);
}
const tsFile = path.join(root, 'tsconfig.base.json');
const ts = JSON.parse(fs.readFileSync(tsFile, 'utf8'));
const paths = ts.compilerOptions.paths;
for (const p of renames) {
  const key = paths[p.now] ? p.now : p.from;
  if (paths[key]) {
    const v = paths[key];
    delete paths[key];
    paths[p.to] = v;
  }
}
writeJson(tsFile, ts);
console.log('Package names applied:', renames.map((p) => p.to).join(', '));
