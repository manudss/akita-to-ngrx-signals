import * as angularCore from '@angular/core';
import * as ngrxSignals from '@ngrx/signals';
import * as ngrxEntities from '@ngrx/signals/entities';
import * as rxjs from 'rxjs';
import * as copyA from '../index';

/**
 * Alias mode installs the library twice (node_modules/@datorama/akita aliased to this package and
 * node_modules/@akita-to-ngrx-signals/core used by the companion packages). Both copies must share
 * one registry, one config, one transaction and one dev/prod mode.
 * The second copy shares Angular, NgRx and RxJS with the first one, as a bundler would.
 */
function loadCopy(): typeof copyA {
  let copy: typeof copyA;
  jest.isolateModules(() => {
    jest.doMock('@angular/core', () => angularCore);
    jest.doMock('@ngrx/signals', () => ngrxSignals);
    jest.doMock('@ngrx/signals/entities', () => ngrxEntities);
    jest.doMock('rxjs', () => rxjs);
    copy = require('../index');
  });
  return copy;
}

const copyB = loadCopy();
const SHARED_KEY = Symbol.for('@akita-to-ngrx-signals/core/shared-state@1');

describe('several copies of the package', () => {
  it('are really two module instances', () => {
    expect(copyB).not.toBe(copyA);
    expect(copyB.Store).not.toBe(copyA.Store);
    expect(copyB.applyTransaction).not.toBe(copyA.applyTransaction);
  });

  it('share the store registry', () => {
    const store = new copyA.Store({ value: 1 }, { name: 'sharedRegistryA' });
    const other = new copyB.EntityStore({}, { name: 'sharedRegistryB' });
    expect(copyB.__stores__).toBe(copyA.__stores__);
    expect(copyB.getStoreByName('sharedRegistryA')).toBe(store);
    expect(copyA.getStoreByName('sharedRegistryB')).toBe(other);
    copyB.runStoreAction('sharedRegistryA', copyB.StoreAction.Update, (update) => update({ value: 2 }));
    expect(store.getValue().value).toBe(2);
    store.destroy();
    expect(copyB.__stores__['sharedRegistryA']).toBeUndefined();
    other.destroy();
  });

  it('share the global config', () => {
    const before = copyA.getAkitaConfig();
    try {
      copyB.akitaConfig({ resettable: true, ttl: 1234 });
      expect(copyA.getAkitaConfig()).toEqual(expect.objectContaining({ resettable: true, ttl: 1234 }));
      const store = new copyA.Store({ value: 1 }, { name: 'sharedConfig' });
      store.update({ value: 5 });
      copyB.resetStores();
      expect(store.getValue().value).toBe(1);
      store.destroy();
    } finally {
      copyA.akitaConfig(before);
    }
  });

  it('share the transaction state: a transaction of one copy batches the stores of the other', () => {
    const storeB = new copyB.EntityStore<any>({}, { name: 'sharedTransactionB' });
    const queryB = new copyB.QueryEntity(storeB);
    const storeA = new copyA.Store({ count: 0 }, { name: 'sharedTransactionA' });
    const queryA = new copyA.Query(storeA);
    const spyB = jest.fn();
    const spyA = jest.fn();
    const subB = queryB.selectAll().subscribe(spyB);
    const subA = queryA.select((s) => s.count).subscribe(spyA);

    copyA.applyTransaction(() => {
      expect(copyB.isTransactionInProcess()).toBe(true);
      storeB.add({ id: 1 });
      storeB.add({ id: 2 });
      storeA.update({ count: 1 });
      storeA.update({ count: 2 });
    });

    expect(copyB.isTransactionInProcess()).toBe(false);
    expect(copyB.transactionManager).toBe(copyA.transactionManager);
    expect(spyB).toHaveBeenCalledTimes(2);
    expect(spyB).toHaveBeenLastCalledWith([{ id: 1 }, { id: 2 }]);
    expect(spyA).toHaveBeenCalledTimes(2);
    expect(spyA).toHaveBeenLastCalledWith(2);
    subA.unsubscribe();
    subB.unsubscribe();
    storeA.destroy();
    storeB.destroy();
  });

  it('share the current action', () => {
    expect(copyB.currentAction).toBe(copyA.currentAction);
    copyA.logAction('From copy A');
    expect(copyB.currentAction.type).toBe('From copy A');
    copyB.resetCustomAction();
    copyB.setAction('From copy B');
    expect(copyA.currentAction.type).toBe('From copy B');
    copyA.resetCustomAction();
  });

  it('share the store lifecycle notifications', () => {
    const added = jest.fn();
    const sub = copyA.selectPersistStateInit().subscribe(added);
    copyB.persistState({ include: ['nothing'], storage: { getItem: () => ({}), setItem: () => undefined, clear: () => undefined } as any }).destroy();
    expect(added).toHaveBeenCalledWith(true);
    sub.unsubscribe();
  });

  it('keep the shared state under a versioned key', () => {
    const shared = (globalThis as any)[SHARED_KEY];
    expect(shared.version).toBe(1);
    expect(shared.stores).toBe(copyA.__stores__);
    expect(Object.keys(globalThis)).not.toContain(SHARED_KEY.toString());
  });

  it('share the dirty check defaults and recognize a QueryEntity of the other copy', () => {
    expect(copyB.dirtyCheckDefaultParams).toBe(copyA.dirtyCheckDefaultParams);
    const store = new copyA.EntityStore<any>({}, { name: 'sharedDirtyCheck' });
    const query = new copyA.QueryEntity(store);
    const plugin = new copyB.DirtyCheckPlugin(query as any, { watchProperty: 'entities' });
    expect((plugin as any).params.watchProperty).toEqual(['entities', 'ids']);
    const plain = new copyB.DirtyCheckPlugin(new copyA.Query(new copyA.Store({ entities: 1 }, { name: 'sharedDirtyCheckPlain' })) as any, { watchProperty: 'entities' as any });
    expect((plain as any).params.watchProperty).toEqual(['entities']);
    plugin.destroy();
    plain.destroy();
    store.destroy();
  });

  it('can be isolated with the opt-out flag set before loading', () => {
    // an isolated copy behaves like a second Akita: it also writes window.$$stores
    const exposed = { stores: (window as any).$$stores, queries: (window as any).$$queries };
    (globalThis as any).__AKITA_TO_NGRX_SIGNALS_ISOLATE__ = true;
    let isolated: typeof copyA;
    try {
      isolated = loadCopy();
    } finally {
      delete (globalThis as any).__AKITA_TO_NGRX_SIGNALS_ISOLATE__;
    }
    expect(isolated.__stores__).not.toBe(copyA.__stores__);
    const store = new isolated.Store({ value: 1 }, { name: 'isolatedStore' });
    expect(copyA.__stores__['isolatedStore']).toBeUndefined();
    isolated.applyTransaction(() => expect(copyA.isTransactionInProcess()).toBe(false));
    isolated.enableAkitaProdMode();
    expect(copyA.isDev()).toBe(true);
    store.destroy();
    (window as any).$$stores = exposed.stores;
    (window as any).$$queries = exposed.queries;
  });

  // keep last: prod mode cannot be turned off again
  it('share the dev/prod mode', () => {
    expect(copyA.isDev()).toBe(true);
    expect(copyA.__DEV__).toBe(true);
    expect((window as any).$$stores).toBe(copyA.__stores__);
    copyB.enableAkitaProdMode();
    expect(copyA.isDev()).toBe(false);
    expect(copyA.__DEV__).toBe(false);
    expect(copyB.__DEV__).toBe(false);
    expect((window as any).$$stores).toBeUndefined();
    // no listener is kept once prod mode is on
    expect((globalThis as any)[SHARED_KEY].env.listeners).toEqual([]);
  });

  it('a copy loaded after prod mode starts in prod mode and does not expose the stores again', () => {
    const late = loadCopy();
    expect(late.isDev()).toBe(false);
    expect(late.__DEV__).toBe(false);
    expect(late.__stores__).toBe(copyA.__stores__);
    expect((window as any).$$stores).toBeUndefined();
  });
});
