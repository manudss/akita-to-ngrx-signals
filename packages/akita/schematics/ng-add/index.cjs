'use strict';
const { ensureDependency, setDependency, migrateTree, aliasTree, packageManagerOf, ensureTsconfig, selfPackage } = require('../lib.cjs');

/** @ngrx/signals majors follow Angular's. Never silently pair an unsupported major with NgRx 19. */
function ngrxRangeFor(tree, context) {
  let pkg;
  try {
    const bytes = tree.read('/package.json');
    if (!bytes) throw new Error('file missing');
    pkg = JSON.parse(bytes.toString('utf8'));
  } catch (error) {
    context.logger.error(`Unable to read /package.json: ${error.message}`);
    throw error;
  }
  const deps = { ...pkg.devDependencies, ...pkg.dependencies };
  const ng = deps['@angular/core'];
  if (deps['@ngrx/signals']) return undefined; // don't override an existing choice
  const version = typeof ng === 'string' && ng.match(/^\s*[~^]?v?(\d+)(?:\.\d+|\.[xX*])?(?:\.\d+|\.[xX*])?(?:[-+][\w.]+)?\s*$/);
  const major = version ? Number(version[1]) : undefined;
  if (major >= 19 && major <= 22) return `^${major}.0.0`;
  if (major !== undefined) {
    context.logger.warn(`Angular ${major} is outside the supported majors (19–22). Choose and install a compatible @ngrx/signals version before migrating.`);
    throw new Error(`Unsupported Angular major: ${major}`);
  }
  context.logger.warn(`Could not infer the Angular major from @angular/core (${ng || 'not declared'}); defaulting to @ngrx/signals ^19.0.0. Check that this matches your Angular version.`);
  return '^19.0.0';
}

function ngAdd(options = {}) {
  return (tree, context) => {
    const self = selfPackage();
    const ngrx = ngrxRangeFor(tree, context);

    // plugin packages have their own versions, unknown here: they use the release tag (pinned by the lockfile)
    const distTag = self.version.includes('-beta.') ? 'beta' : 'latest';
    const alias = options.alias === true;

    ensureTsconfig(tree, context);

    if (!options.skipMigration) {
      // alias mode keeps the @datorama/akita* imports: only the Akita devtools are removed
      const { changed, unknown, devtoolsManual } = migrateTree(tree, options.path || '/', distTag, { rewrite: !alias });
      context.logger.info(alias ? `Akita devtools removed in ${changed.length} file(s); @datorama/akita imports are kept (alias mode).` : `Akita imports migrated in ${changed.length} file(s).`);
      if (devtoolsManual.length) context.logger.warn(`Akita devtools removed, but check the leftovers in: ${devtoolsManual.join(', ')} (the ngrx signal store replaces them).`);
      if (unknown.length) context.logger.warn(`No replacement available (not migrated): ${unknown.join(', ')}`);
    }
    if (setDependency(tree, '@akita-to-ngrx-signals/core', `^${self.version}`)) context.logger.info('Added @akita-to-ngrx-signals/core to dependencies');
    if (alias) {
      const packageManager = packageManagerOf(tree, options.packageManager);
      const { changed, aliased } = aliasTree(tree, options.path || '/', { packageManager, coreRange: `^${self.version}`, companionRange: distTag });
      if (changed.length) context.logger.info(`Aliased ${aliased.join(', ')} to the @akita-to-ngrx-signals packages for ${packageManager} in ${changed.join(', ')}.`);
    }
    if (ngrx && ensureDependency(tree, '@ngrx/signals', ngrx)) context.logger.info(`Added @ngrx/signals ${ngrx} to dependencies`);

    if (!options.skipInstall) {
      const { NodePackageInstallTask } = require('@angular-devkit/schematics/tasks');
      context.addTask(new NodePackageInstallTask());
    }
    return tree;
  };
}

module.exports = { ngAdd };
