'use strict';
const { migrateTree } = require('../lib.cjs');

function migrateImports(options = {}) {
  return (tree, context) => {
    const { changed, unknown, devtoolsManual } = migrateTree(tree, options.path || '/');
    context.logger.info(`Akita imports migrated in ${changed.length} file(s).`);
    if (devtoolsManual.length) context.logger.warn(`Akita devtools removed, but check the leftovers in: ${devtoolsManual.join(', ')} (the ngrx signal store replaces them).`);
    if (unknown.length) context.logger.warn(`No replacement available (not migrated): ${unknown.join(', ')}`);
    if (changed.length && !options.skipInstall) {
      const { NodePackageInstallTask } = require('@angular-devkit/schematics/tasks');
      context.addTask(new NodePackageInstallTask());
    }
    return tree;
  };
}

module.exports = { migrateImports };
