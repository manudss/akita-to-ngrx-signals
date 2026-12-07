'use strict';
const { ensureDependency, setDependency, migrateTree, ensureTsconfig, selfPackage } = require('../lib.cjs');

/**
 * @ngrx/signals majors follow Angular's: install the one matching the app's @angular/core
 * (19 to 22 are supported), or ^19.0.0 when it can't be told. The peer range stays wider.
 */
function ngrxRangeFor(tree) {
  try {
    const pkg = JSON.parse(tree.read('/package.json').toString('utf8'));
    const ng = (pkg.dependencies && pkg.dependencies['@angular/core']) || (pkg.devDependencies && pkg.devDependencies['@angular/core']) || '';
    const major = parseInt(String(ng).replace(/^[^\d]*/, ''), 10);
    if (major >= 19 && major <= 22) return `^${major}.0.0`;
  } catch (e) {
    /* fall through */
  }
  return '^19.0.0';
}

function ngAdd(options = {}) {
  return (tree, context) => {
    const self = selfPackage();
    const ngrx = ngrxRangeFor(tree);

    ensureTsconfig(tree, context);

    if (!options.skipMigration) {
      const { changed, unknown, devtoolsManual } = migrateTree(tree, options.path || '/');
      context.logger.info(`Akita imports migrated in ${changed.length} file(s).`);
      if (devtoolsManual.length) context.logger.warn(`Akita devtools removed, but check the leftovers in: ${devtoolsManual.join(', ')} (the ngrx signal store replaces them).`);
      if (unknown.length) context.logger.warn(`No replacement available (not migrated): ${unknown.join(', ')}`);
    }
    if (setDependency(tree, '@akita-to-ngrx-signals/core', `^${self.version}`)) context.logger.info('Added akita-to-ngrx-signals to dependencies');
    if (ensureDependency(tree, '@ngrx/signals', ngrx)) context.logger.info(`Added @ngrx/signals ${ngrx} to dependencies`);

    if (!options.skipInstall) {
      const { NodePackageInstallTask } = require('@angular-devkit/schematics/tasks');
      context.addTask(new NodePackageInstallTask());
    }
    return tree;
  };
}

module.exports = { ngAdd };
