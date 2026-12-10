/**
 * @jest-environment node
 */
import { SchematicTestRunner, UnitTestTree } from '@angular-devkit/schematics/testing';
import * as path from 'path';

// Fictional Angular project, written with the old package name on purpose.
const OLD = '@datorama/akita';
const packageVersion = require('../../package.json').version as string;
const expectedDistTag = packageVersion.includes('-beta.') ? 'beta' : 'latest';
const OLD_ENTITY = '@datorama/akita-ng-entity-service';
const OLD_EFFECTS = '@datorama/akita-ng-effects';

const files: Record<string, string> = {
  '/package.json': JSON.stringify({ name: 'fake-app', dependencies: { '@datorama/akita-ngdevtools': '^7.0.0', '@angular/core': '^19.0.0', [OLD]: '^7.0.0', [OLD_ENTITY]: '^7.0.0', [OLD_EFFECTS]: '^1.0.6', rxjs: '~7.8.0' } }, null, 2) + '\n',
  '/tsconfig.json': JSON.stringify({ compilerOptions: { target: 'ES2022' } }, null, 2) + '\n',
  '/src/app/todos/todos.store.ts': `import { EntityStore, StoreConfig } from '${OLD}';\n@StoreConfig({ name: 'todos' })\nexport class TodosStore extends EntityStore<any> {}\n`,
  '/src/app/todos/todos.service.ts': `import { NgEntityService } from '${OLD_ENTITY}';\nconst lazy = () => import('${OLD}');\n`,
  '/src/app/effects.ts': `import { Actions, Effect, ofType } from '${OLD_EFFECTS}';\n`,
  '/src/app/other.ts': `import { devtools } from '@datorama/akita-ngdevtools';\nexport const x = 1;\n`,
  '/src/app/app.module.ts': `import { NgModule } from '@angular/core';
import { AkitaNgDevtools } from '@datorama/akita-ngdevtools';
import { environment } from '../environments/environment';
@NgModule({
  imports: [
    environment.production ? [] : AkitaNgDevtools.forRoot(),
  ],
})
export class AppModule {}
`,
  '/src/main.ts': `import { akitaDevtools } from '@datorama/akita-ngdevtools';\nakitaDevtools();\nconsole.log('boot');\n`,
  '/node_modules/foo/index.ts': `import { Store } from '${OLD}';\n`,
};

function project(): UnitTestTree {
  const tree = new UnitTestTree(new (require('@angular-devkit/schematics').HostTree)());
  Object.entries(files).forEach(([p, c]) => tree.create(p, c));
  return tree;
}

describe('schematics', () => {
  const runner = new SchematicTestRunner('@akita-to-ngrx-signals/core', path.join(__dirname, '../../schematics/collection.json'));

  it('ng-add installs the @ngrx/signals major matching the app Angular major', async () => {
    const tree = project();
    const pkg = JSON.parse(tree.readContent('/package.json'));
    pkg.dependencies['@angular/core'] = '^21.1.0';
    tree.overwrite('/package.json', JSON.stringify(pkg, null, 2));
    const out = await runner.runSchematic('ng-add', { skipInstall: true }, tree);
    expect(JSON.parse(out.readContent('/package.json')).dependencies['@ngrx/signals']).toBe('^21.0.0');
  });

  it('warns when an Angular tag prevents version detection', async () => {
    const tree = project();
    const pkg = JSON.parse(tree.readContent('/package.json'));
    pkg.dependencies['@angular/core'] = 'next';
    tree.overwrite('/package.json', JSON.stringify(pkg));
    const warnings: string[] = [];
    const sub = runner.logger.subscribe((entry) => { if (entry.level === 'warn') warnings.push(entry.message); });
    try {
      const out = await runner.runSchematic('ng-add', { skipInstall: true }, tree);
      expect(JSON.parse(out.readContent('/package.json')).dependencies['@ngrx/signals']).toBe('^19.0.0');
      expect(warnings.some((msg) => msg.includes('Could not infer the Angular major'))).toBe(true);
    } finally {
      sub.unsubscribe();
    }
  });

  it('rejects unsupported Angular majors instead of installing NgRx 19', async () => {
    const tree = project();
    const pkg = JSON.parse(tree.readContent('/package.json'));
    pkg.dependencies['@angular/core'] = '^23.0.0';
    tree.overwrite('/package.json', JSON.stringify(pkg));
    await expect(runner.runSchematic('ng-add', { skipInstall: true }, tree)).rejects.toThrow('Unsupported Angular major: 23');
  });

  it('logs an unreadable manifest and aborts', async () => {
    const tree = project();
    tree.overwrite('/package.json', '{');
    const errors: string[] = [];
    const sub = runner.logger.subscribe((entry) => { if (entry.level === 'error') errors.push(entry.message); });
    try {
      await expect(runner.runSchematic('ng-add', { skipInstall: true }, tree)).rejects.toThrow();
      expect(errors.some((msg) => msg.includes('Unable to read /package.json'))).toBe(true);
    } finally {
      sub.unsubscribe();
    }
  });

  it('ng-add installs deps, configures tsconfig and migrates all imports', async () => {
    const tree = await runner.runSchematic('ng-add', { skipInstall: true }, project());
    const pkg = JSON.parse(tree.readContent('/package.json'));
    expect(pkg.dependencies['@akita-to-ngrx-signals/core']).toMatch(/^\^\d+\.\d+\.\d+/);
    expect(pkg.dependencies['@ngrx/signals']).toBe('^19.0.0');
    expect(pkg.dependencies[OLD]).toBeUndefined();
    expect(pkg.dependencies[OLD_EFFECTS]).toBeUndefined();
    expect(pkg.dependencies['@akita-to-ngrx-signals/ng-effects']).toBe(expectedDistTag);
    expect(tree.readContent('/src/app/effects.ts')).toContain(`'@akita-to-ngrx-signals/ng-effects'`);
    expect(pkg.dependencies['@datorama/akita-ngdevtools']).toBeUndefined();
    expect(pkg.dependencies[OLD_ENTITY]).toBeUndefined();
    expect(pkg.dependencies['@akita-to-ngrx-signals/ng-entity-service']).toBe(expectedDistTag);
    expect(JSON.parse(tree.readContent('/tsconfig.json')).compilerOptions.experimentalDecorators).toBe(true);
    expect(tree.readContent('/src/app/todos/todos.store.ts')).toContain(`from '@akita-to-ngrx-signals/core'`);
    expect(tree.readContent('/src/app/todos/todos.service.ts')).toContain(`from '@akita-to-ngrx-signals/ng-entity-service'`);
    expect(tree.readContent('/src/app/todos/todos.service.ts')).toContain(`import('@akita-to-ngrx-signals/core')`);
    // untouched: node_modules and packages with no replacement
    expect(tree.readContent('/node_modules/foo/index.ts')).toContain(OLD);
    // devtools are removed (the ngrx signal store replaces them)
    expect(tree.readContent('/src/app/other.ts')).not.toContain('ngdevtools');
    expect(tree.readContent('/src/app/app.module.ts')).not.toMatch(/Devtools|ngdevtools/);
    expect(tree.readContent('/src/app/app.module.ts')).toContain('imports: [');
    expect(tree.readContent('/src/main.ts')).toBe(`console.log('boot');\n`);
  });

  it('ng-add schedules the package install by default', async () => {
    await runner.runSchematic('ng-add', {}, project());
    expect(runner.tasks.some((t) => t.name === 'node-package')).toBe(true);
  });

  it('ng-add is idempotent', async () => {
    const once = await runner.runSchematic('ng-add', { skipInstall: true }, project());
    const twice = await runner.runSchematic('ng-add', { skipInstall: true }, once);
    expect(twice.readContent('/package.json')).toBe(once.readContent('/package.json'));
  });

  it('migrate-imports only rewrites imports', async () => {
    const tree = await runner.runSchematic('migrate-imports', { skipInstall: true }, project());
    expect(tree.readContent('/src/app/todos/todos.store.ts')).toContain(`from '@akita-to-ngrx-signals/core'`);
    expect(JSON.parse(tree.readContent('/package.json')).dependencies['@ngrx/signals']).toBeUndefined();
  });
});
