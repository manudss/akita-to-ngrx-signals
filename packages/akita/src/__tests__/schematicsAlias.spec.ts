/**
 * @jest-environment node
 */
import { SchematicTestRunner, UnitTestTree } from '@angular-devkit/schematics/testing';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const { alias, aliasPackageJson, detectPackageManager } = require('../../../../tools/migration/migrate-akita-imports.cjs');

// Fictional Angular project, written with the old package names on purpose.
const OLD = '@datorama/akita';
const OLD_ENTITY = '@datorama/akita-ng-entity-service';
const OLD_EFFECTS = '@datorama/akita-ng-effects';
const OLD_ROUTER = '@datorama/akita-ng-router-store';
const version = require('../../package.json').version as string;
const distTag = version.includes('-beta.') ? 'beta' : 'latest';
const CORE_ALIAS = `npm:@akita-to-ngrx-signals/core@^${version}`;
const ENTITY_ALIAS = `npm:@akita-to-ngrx-signals/ng-entity-service@${distTag}`;
const EFFECTS_ALIAS = `npm:@akita-to-ngrx-signals/ng-effects@${distTag}`;

const files: Record<string, string> = {
  '/package.json':
    JSON.stringify(
      {
        name: 'fake-app',
        dependencies: {
          '@angular/core': '^20.0.0',
          '@datorama/akita-ngdevtools': '^7.0.0',
          [OLD]: '^7.0.0',
          [OLD_ENTITY]: '^7.0.0',
          [OLD_EFFECTS]: '^1.0.6',
          'some-akita-lib': '^3.0.0',
          rxjs: '~7.8.0',
        },
      },
      null,
      2
    ) + '\n',
  '/tsconfig.json': JSON.stringify({ compilerOptions: { target: 'ES2022' } }, null, 2) + '\n',
  '/src/app/todos/todos.store.ts': `import { EntityStore, StoreConfig } from '${OLD}';\n@StoreConfig({ name: 'todos' })\nexport class TodosStore extends EntityStore<any> {}\n`,
  '/src/app/todos/todos.service.ts': `import { NgEntityService } from '${OLD_ENTITY}';\nconst lazy = () => import('${OLD}');\n`,
  '/src/app/effects.ts': `import { Actions, Effect, ofType } from '${OLD_EFFECTS}';\n`,
  '/src/main.ts': `import { akitaDevtools } from '@datorama/akita-ngdevtools';\nakitaDevtools();\nconsole.log('boot');\n`,
  '/projects/lib/package.json': JSON.stringify({ name: 'lib', dependencies: { [OLD]: '^7.0.0' }, peerDependencies: { [OLD]: '^7.0.0' } }, null, 2) + '\n',
  '/node_modules/some-akita-lib/package.json': JSON.stringify({ name: 'some-akita-lib', dependencies: { [OLD]: '^7.0.0' } }, null, 2) + '\n',
  '/node_modules/some-akita-lib/index.js': `import { Store } from '${OLD}';\n`,
};

function project(extra: Record<string, string> = {}): UnitTestTree {
  const tree = new UnitTestTree(new (require('@angular-devkit/schematics').HostTree)());
  Object.entries({ ...files, ...extra }).forEach(([p, c]) => tree.create(p, c));
  return tree;
}

const pkgOf = (tree: UnitTestTree, file = '/package.json') => JSON.parse(tree.readContent(file));

describe('ng-add alias mode', () => {
  const runner = new SchematicTestRunner('@akita-to-ngrx-signals/core', path.join(__dirname, '../../schematics/collection.json'));

  it('is opt-in: the default still rewrites the imports', async () => {
    const tree = await runner.runSchematic('ng-add', { skipInstall: true }, project());
    expect(tree.readContent('/src/app/todos/todos.store.ts')).toContain(`from '@akita-to-ngrx-signals/core'`);
    expect(pkgOf(tree).dependencies[OLD]).toBeUndefined();
    expect(pkgOf(tree).overrides).toBeUndefined();
  });

  it('npm: keeps the imports, aliases the packages and adds overrides', async () => {
    const tree = await runner.runSchematic('ng-add', { skipInstall: true, alias: true }, project({ '/package-lock.json': '{}' }));
    const pkg = pkgOf(tree);
    expect(pkg.dependencies[OLD]).toBe(CORE_ALIAS);
    expect(pkg.dependencies[OLD_ENTITY]).toBe(ENTITY_ALIAS);
    expect(pkg.dependencies[OLD_EFFECTS]).toBe(EFFECTS_ALIAS);
    expect(pkg.dependencies[OLD_ROUTER]).toBeUndefined();
    expect(pkg.dependencies['@akita-to-ngrx-signals/core']).toBe(`^${version}`);
    expect(pkg.dependencies['@akita-to-ngrx-signals/ng-entity-service']).toBeUndefined();
    expect(pkg.dependencies['@ngrx/signals']).toBe('^20.0.0');
    expect(pkg.dependencies['@datorama/akita-ngdevtools']).toBeUndefined();
    expect(pkg.overrides).toEqual({ [OLD]: `$${OLD}`, [OLD_ENTITY]: `$${OLD_ENTITY}`, [OLD_EFFECTS]: `$${OLD_EFFECTS}` });
    expect(pkg.resolutions).toBeUndefined();
    expect(pkg.pnpm).toBeUndefined();
    // imports are kept, devtools removed, decorators enabled
    expect(tree.readContent('/src/app/todos/todos.store.ts')).toContain(`from '${OLD}'`);
    expect(tree.readContent('/src/app/todos/todos.service.ts')).toContain(`from '${OLD_ENTITY}'`);
    expect(tree.readContent('/src/app/todos/todos.service.ts')).toContain(`import('${OLD}')`);
    expect(tree.readContent('/src/app/effects.ts')).toContain(`from '${OLD_EFFECTS}'`);
    expect(tree.readContent('/src/main.ts')).toBe(`console.log('boot');\n`);
    expect(pkgOf(tree, '/tsconfig.json').compilerOptions.experimentalDecorators).toBe(true);
  });

  it('yarn 1: adds resolutions for every depth', async () => {
    const tree = await runner.runSchematic('ng-add', { skipInstall: true, alias: true }, project({ '/yarn.lock': '' }));
    const pkg = pkgOf(tree);
    expect(pkg.dependencies[OLD]).toBe(CORE_ALIAS);
    expect(pkg.resolutions).toEqual({ [`**/${OLD}`]: CORE_ALIAS, [`**/${OLD_ENTITY}`]: ENTITY_ALIAS, [`**/${OLD_EFFECTS}`]: EFFECTS_ALIAS });
    expect(pkg.overrides).toBeUndefined();
  });

  it('yarn 2+: adds resolutions without the glob', async () => {
    const tree = await runner.runSchematic('ng-add', { skipInstall: true, alias: true }, project({ '/yarn.lock': '', '/.yarnrc.yml': 'nodeLinker: node-modules\n' }));
    expect(pkgOf(tree).resolutions).toEqual({ [OLD]: CORE_ALIAS, [OLD_ENTITY]: ENTITY_ALIAS, [OLD_EFFECTS]: EFFECTS_ALIAS });
  });

  it('pnpm: adds pnpm.overrides and accepts the alias for peer dependencies', async () => {
    const tree = await runner.runSchematic('ng-add', { skipInstall: true, alias: true }, project({ '/pnpm-lock.yaml': 'lockfileVersion: 9.0\n' }));
    const pkg = pkgOf(tree);
    expect(pkg.dependencies[OLD]).toBe(CORE_ALIAS);
    expect(pkg.pnpm.overrides).toEqual({ [OLD]: CORE_ALIAS, [OLD_ENTITY]: ENTITY_ALIAS, [OLD_EFFECTS]: EFFECTS_ALIAS });
    expect(pkg.pnpm.peerDependencyRules.allowedVersions).toEqual({ [OLD]: `^${version}` });
    expect(pkg.overrides).toBeUndefined();
    expect(pkg.resolutions).toBeUndefined();
  });

  it('detects the package manager from packageManager or angular.json, the option wins', async () => {
    const fromField = project();
    const pkg = pkgOf(fromField);
    pkg.packageManager = 'pnpm@9.1.0';
    fromField.overwrite('/package.json', JSON.stringify(pkg, null, 2) + '\n');
    expect(pkgOf(await runner.runSchematic('ng-add', { skipInstall: true, alias: true }, fromField)).pnpm.overrides[OLD]).toBe(CORE_ALIAS);

    const fromCli = project({ '/angular.json': JSON.stringify({ cli: { packageManager: 'yarn' } }) });
    expect(pkgOf(await runner.runSchematic('ng-add', { skipInstall: true, alias: true }, fromCli)).resolutions[`**/${OLD}`]).toBe(CORE_ALIAS);

    const forced = await runner.runSchematic('ng-add', { skipInstall: true, alias: true, packageManager: 'yarn' }, project({ '/package-lock.json': '{}' }));
    expect(pkgOf(forced).resolutions[`**/${OLD}`]).toBe(CORE_ALIAS);
    expect(pkgOf(forced).overrides).toBeUndefined();
  });

  it('adds the core alias even without a direct @datorama/akita dependency, never unused companions', async () => {
    const tree = project();
    tree.overwrite('/package.json', JSON.stringify({ name: 'fake-app', dependencies: { '@angular/core': '^19.0.0', 'some-akita-lib': '^3.0.0' } }, null, 2) + '\n');
    const pkg = pkgOf(await runner.runSchematic('ng-add', { skipInstall: true, alias: true }, tree));
    expect(pkg.dependencies[OLD]).toBe(CORE_ALIAS);
    expect(Object.keys(pkg.dependencies)).toEqual([...Object.keys(pkg.dependencies)].sort());
    expect(pkg.overrides).toEqual({ [OLD]: `$${OLD}` });
  });

  it('aliases nested workspace packages without overrides and leaves node_modules alone', async () => {
    const tree = await runner.runSchematic('ng-add', { skipInstall: true, alias: true }, project());
    const lib = pkgOf(tree, '/projects/lib/package.json');
    expect(lib.dependencies[OLD]).toBe(CORE_ALIAS);
    expect(lib.peerDependencies[OLD]).toBe('^7.0.0');
    expect(lib.overrides).toBeUndefined();
    expect(tree.readContent('/node_modules/some-akita-lib/package.json')).toBe(files['/node_modules/some-akita-lib/package.json']);
    expect(tree.readContent('/node_modules/some-akita-lib/index.js')).toBe(files['/node_modules/some-akita-lib/index.js']);
  });

  it('is idempotent', async () => {
    const once = await runner.runSchematic('ng-add', { skipInstall: true, alias: true }, project({ '/yarn.lock': '' }));
    const twice = await runner.runSchematic('ng-add', { skipInstall: true, alias: true }, once);
    expect(twice.readContent('/package.json')).toBe(once.readContent('/package.json'));
    expect(twice.readContent('/projects/lib/package.json')).toBe(once.readContent('/projects/lib/package.json'));
  });
});

describe('migrate-akita-imports --alias', () => {
  const names = [
    { from: '@datorama/akita', to: '@new/core' },
    { from: '@datorama/akita-ng-entity-service', to: '@new/entity-service' },
  ];

  it('aliasPackageJson keeps the key order and the indentation', () => {
    const text = JSON.stringify({ dependencies: { a: '1', '@datorama/akita': '^7.0.0', z: '1' } }, null, 4) + '\n';
    const res = aliasPackageJson(text, names, { packageManager: 'npm', coreRange: '^9.0.0' });
    expect(Object.keys(JSON.parse(res.text).dependencies)).toEqual(['a', '@datorama/akita', 'z']);
    expect(JSON.parse(res.text).dependencies['@datorama/akita']).toBe('npm:@new/core@^9.0.0');
    expect(res.text.startsWith('{\n    "dependencies"')).toBe(true);
    expect(res.aliased.map((n) => n.from)).toEqual(['@datorama/akita']);
  });

  it('the CLI refuses --package-manager without a valid value', () => {
    const cli = path.join(__dirname, '../../../../tools/migration/migrate-akita-imports.cjs');
    const missing = require('child_process').spawnSync(process.execPath, [cli, os.tmpdir(), '--alias', '--dry-run', '--package-manager'], { encoding: 'utf8' });
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain('--package-manager must be followed by npm, yarn or pnpm (got nothing)');
    const wrong = require('child_process').spawnSync(process.execPath, [cli, os.tmpdir(), '--package-manager', 'bun', '--alias'], { encoding: 'utf8' });
    expect(wrong.status).toBe(1);
    expect(wrong.stderr).toContain('(got bun)');
  });

  it('detectPackageManager prefers the lockfile', () => {
    const has =
      (...list: string[]) =>
      (f: string) =>
        list.includes(f);
    expect(detectPackageManager(has('pnpm-lock.yaml'), { packageManager: 'yarn@1.22.0' })).toBe('pnpm');
    expect(detectPackageManager(has('yarn.lock'))).toBe('yarn');
    expect(detectPackageManager(has('yarn.lock'), { packageManager: 'yarn@4.1.0' })).toBe('yarn-berry');
    expect(detectPackageManager(has('package-lock.json'))).toBe('npm');
    expect(detectPackageManager(has(), { packageManager: 'yarn@3.0.0' })).toBe('yarn-berry');
    expect(detectPackageManager(has(), {}, 'pnpm')).toBe('pnpm');
    expect(detectPackageManager(has())).toBe('npm');
  });

  it('alias() edits package.json files on disk only', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'akita-alias-'));
    try {
      const src = `import { Store } from '@datorama/akita';\n`;
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ dependencies: { '@datorama/akita': '^7.0.0', '@datorama/akita-ng-entity-service': '^7.0.0' } }, null, 2) + '\n');
      fs.writeFileSync(path.join(dir, 'yarn.lock'), '');
      fs.writeFileSync(path.join(dir, 'store.ts'), src);

      const dry = alias([dir], { names, version: '9.1.0', dryRun: true });
      expect(dry.changed).toHaveLength(1);
      expect(JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).resolutions).toBeUndefined();

      const res = alias([dir], { names, version: '9.1.0' });
      expect(res.changed[0].packageManager).toBe('yarn');
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
      expect(pkg.dependencies).toEqual({ '@datorama/akita': 'npm:@new/core@^9.1.0', '@datorama/akita-ng-entity-service': 'npm:@new/entity-service@latest', '@new/core': '^9.1.0' });
      expect(pkg.resolutions).toEqual({ '**/@datorama/akita': 'npm:@new/core@^9.1.0', '**/@datorama/akita-ng-entity-service': 'npm:@new/entity-service@latest' });
      expect(fs.readFileSync(path.join(dir, 'store.ts'), 'utf8')).toBe(src);
      expect(alias([dir], { names, version: '9.1.0' }).changed).toHaveLength(0);

      const beta = alias([dir], { names, version: '9.2.0-beta.1', packageManager: 'npm' });
      expect(beta.changed).toHaveLength(1);
      const next = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
      expect(next.dependencies['@datorama/akita-ng-entity-service']).toBe('npm:@new/entity-service@beta');
      expect(next.overrides).toEqual({ '@datorama/akita': '$@datorama/akita', '@datorama/akita-ng-entity-service': '$@datorama/akita-ng-entity-service' });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
