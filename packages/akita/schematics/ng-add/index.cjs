'use strict';
const { ensureDependency, setDependency, migrateTree, ensureTsconfig, selfPackage } = require('../lib.cjs');

function ngAdd(options = {}) {
  return (tree, context) => {
    const self = selfPackage();
    const ngrx = (self.peerDependencies && self.peerDependencies['@ngrx/signals']) || '^19.0.0';

    ensureTsconfig(tree, context);

    if (!options.skipMigration) {
      const { changed, unknown, devtoolsManual } = migrateTree(tree, options.path || '/');
      context.logger.info(`Akita imports migrated in ${changed.length} file(s).`);
      if (devtoolsManual.length) context.logger.warn(`Akita devtools removed, but check the leftovers in: ${devtoolsManual.join(', ')} (the ngrx signal store replaces them).`);
      if (unknown.length) context.logger.warn(`No replacement available (not migrated): ${unknown.join(', ')}`);
    }
    if (setDependency(tree, 'akita-to-ngrx-signals', `^${self.version}`)) context.logger.info('Added akita-to-ngrx-signals to dependencies');
    if (ensureDependency(tree, '@ngrx/signals', ngrx)) context.logger.info(`Added @ngrx/signals ${ngrx} to dependencies`);

    if (!options.skipInstall) {
      const { NodePackageInstallTask } = require('@angular-devkit/schematics/tasks');
      context.addTask(new NodePackageInstallTask());
    }
    return tree;
  };
}

module.exports = { ngAdd };
