const { rewriteText, rewritePackageJson } = require('../../../../tools/migration/migrate-akita-imports.cjs');

const names = [
  { from: '@datorama/akita', to: '@new/core' },
  { from: '@datorama/akita-ng-entity-service', to: '@new/entity-service' },
  { from: '@datorama/akita-ng-router-store', to: '@new/router-store' },
];

describe('migrate-akita-imports', () => {
  it('rewrites import, require, dynamic import and subpaths', () => {
    const src = [
      `import { Store } from '@datorama/akita';`,
      `import { NgEntityService } from "@datorama/akita-ng-entity-service";`,
      `const a = require('@datorama/akita');`,
      `const b = await import('@datorama/akita-ng-router-store');`,
      `import x from '@datorama/akita/lib/thing';`,
    ].join('\n');
    const { text, count } = rewriteText(src, names);
    expect(count).toBe(5);
    expect(text).toContain(`from '@new/core'`);
    expect(text).toContain(`from "@new/entity-service"`);
    expect(text).toContain(`require('@new/core')`);
    expect(text).toContain(`import('@new/router-store')`);
    expect(text).toContain(`'@new/core/lib/thing'`);
    expect(text).not.toContain('@datorama');
  });

  it('does not touch unknown akita packages', () => {
    const { text, count } = rewriteText(`import a from '@datorama/akita-ngdevtools';`, names);
    expect(count).toBe(0);
    expect(text).toContain('@datorama/akita-ngdevtools');
  });

  it('renames dependencies in package.json and uses latest as the range', () => {
    const pkg = JSON.stringify({ dependencies: { '@datorama/akita': '^8.0.1', rxjs: '7' } }, null, 2) + '\n';
    const { text } = rewritePackageJson(pkg, names);
    const json = JSON.parse(text);
    expect(json.dependencies['@new/core']).toBe('latest');
    expect(json.dependencies['@datorama/akita']).toBeUndefined();
    expect(text.endsWith('\n')).toBe(true);
  });
});
