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
function loadSecondCopy(): typeof copyA {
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

const copyB = loadSecondCopy();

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

  // keep last: prod mode cannot be turned off again
  it('share the dev/prod mode', () => {
    expect(copyA.isDev()).toBe(true);
    expect(copyA.__DEV__).toBe(true);
    copyB.enableAkitaProdMode();
    expect(copyA.isDev()).toBe(false);
    expect(copyA.__DEV__).toBe(false);
    expect(copyB.__DEV__).toBe(false);
  });
});
