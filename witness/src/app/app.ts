import { Component, isDevMode } from '@angular/core';
import { patchState, withMethods } from '@ngrx/signals';
import { VERSION as ngrxVersion } from '@angular/core';
import { applyTransaction, enableAkitaProdMode, EntityStore, getStoreByName, Query, QueryEntity, Store } from '@akita-to-ngrx-signals/core';
// A third-party package that imports @datorama/akita, installed as a second copy of the core tarball (alias mode)
import { createLegacyStore, LEGACY_STORE_NAME, legacyIsDev, LegacyStore } from 'legacy-akita-lib';

interface Check {
  name: string;
  ok: boolean;
  detail?: string;
}

/** Runs the checks that depend on how @ngrx/signals exposes its state source. */
function runChecks(): Check[] {
  const checks: Check[] = [];
  const check = (name: string, ok: boolean, detail?: string) => checks.push({ name, ok, detail });

  // 1. Store update + select emits
  const store = new Store<{ count: number; label?: string; extra?: string }>({ count: 0, label: 'a', extra: 'x' }, { name: 'witness' });
  const query = new Query(store);
  const seen: number[] = [];
  query.select((s) => s.count).subscribe((v) => seen.push(v));
  store.update({ count: 1 });
  store.update((s) => ({ count: s.count + 1 }));
  check('Store.update emits through select()', JSON.stringify(seen) === '[0,1,2]', JSON.stringify(seen));

  // 2. Removed keys are really removed (replace semantics via the fn form)
  store._setState(() => ({ count: 5 }) as any);
  const keys = Object.keys(store.getValue()).sort().join(',');
  check('_setState(fn) removes keys that disappeared', keys === 'count', keys);
  check('select() sees count 5 after replace', seen[seen.length - 1] === 5, JSON.stringify(seen));

  // 3. New key added after construction survives
  store._setState((s) => ({ ...s, added: true }) as any);
  check('_setState adds a new key', (store.getValue() as any).added === true);

  // 4. Direct patchState on the signal store reaches the Akita observable (state source detection)
  patchState(store.signalStore as any, { count: 42 } as any);
  check('patchState(signalStore) reaches select()', seen[seen.length - 1] === 42, JSON.stringify(seen));

  const counter = new Store<{ count: number }>({ count: 0 }, {
    name: 'witness-custom-counter',
    signalFeatures: [withMethods((signalStore) => ({ clear: () => patchState(signalStore, { count: 0 }) }))],
  });
  const counterQuery = new Query(counter);
  const reads: number[] = [];
  counterQuery.select('count').subscribe((value) => reads.push(value));
  const count = counterQuery.selectSignal((state) => state.count);
  counter.update({ count: 7 });
  check('Akita update reaches the Angular signal selector', count() === 7);
  counter.signalStore.clear();
  check('Custom NgRx method reaches both selectors', count() === 0 && reads.join(',') === '0,7,0');
  counter.destroy();

  // 5. EntityStore + QueryEntity
  const es = new EntityStore<{ entities?: any; ids?: any; filter: string }>({ filter: 'all' } as any, { name: 'witnessEntities' });
  const qe = new QueryEntity<any>(es as any);
  const lens: number[] = [];
  qe.selectAll().subscribe((a: any[]) => lens.push(a.length));
  es.add([{ id: 1, title: 'one' }, { id: 2, title: 'two' }] as any);
  es.update(1, { title: 'uno' } as any);
  es.remove(2);
  check('EntityStore add/remove emits through selectAll()', JSON.stringify(lens) === '[0,2,2,1]' || lens[lens.length - 1] === 1, JSON.stringify(lens));
  check('EntityStore update applied', (qe.getEntity(1) as any)?.title === 'uno');
  es._setState(() => ({ entities: {}, ids: [] }) as any);
  check('EntityStore replace drops non-entity key', !('filter' in (es.getValue() as any)), Object.keys(es.getValue() as any).join(','));

  // 6. Alias mode: two copies of the package (@datorama/akita and @akita-to-ngrx-signals/core) share their globals
  const legacy = createLegacyStore();
  check('Alias mode: @datorama/akita is a second copy of the package', LegacyStore !== Store);
  const registered: unknown = getStoreByName(LEGACY_STORE_NAME);
  check('Alias mode: the third-party store is in the shared registry', registered === legacy.store);
  const legacySeen: number[] = [];
  legacy.query.select((s) => s.count).subscribe((v) => legacySeen.push(v));
  applyTransaction(() => {
    legacy.store.update({ count: 1 });
    legacy.store.update({ count: 2 });
  });
  check('Alias mode: a core transaction batches the third-party store', legacySeen.join(',') === '0,2', legacySeen.join(','));
  enableAkitaProdMode();
  check('Alias mode: prod mode applies to both copies', legacyIsDev() === false);
  return checks;
}

@Component({
  selector: 'app-root',
  template: `
    <h1>akita-to-ngrx-signals witness</h1>
    <p id="env">Angular {{ ngVersion }} | @ngrx/signals ({{ ngrx }}) | mode: {{ mode }}</p>
    <p id="summary">{{ passed }}/{{ checks.length }} checks passed</p>
    <ul>
      @for (c of checks; track c.name) {
        <li [class]="c.ok ? 'ok' : 'ko'">{{ c.ok ? 'PASS' : 'FAIL' }}: {{ c.name }} {{ c.ok ? '' : '(' + c.detail + ')' }}</li>
      }
    </ul>
  `,
})
export class App {
  ngVersion = ngVersionString();
  ngrx = '22.x';
  mode = isDevMode() ? 'development' : 'production';
  checks = runChecks();
  passed = this.checks.filter((c) => c.ok).length;
  constructor() {
    (globalThis as any).__witness = { passed: this.passed, total: this.checks.length, checks: this.checks, mode: this.mode };
  }
}

function ngVersionString(): string {
  return ngrxVersion.full;
}
