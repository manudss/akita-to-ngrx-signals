/**
 * Akita parity cases whose failure depends on the @ngrx/signals state source layout
 * (19.0: one signal; >= 19.1: one signal per key, patchState ignores unknown keys). Run on each version by the CI matrix.
 */
import { computed } from '@angular/core';
import { EntityStore } from '../lib/entityStore';
import { Query } from '../lib/query';
import { Store } from '../lib/store';
import { StoreConfig } from '../lib/storeConfig';

@StoreConfig({ name: 'parityAcross-session' })
class SessionStore extends Store<any> {
  constructor() {
    super({});
  }
}

@StoreConfig({ name: 'parityAcross-items' })
class ItemsStore extends EntityStore<any> {
  constructor() {
    super();
  }
}

describe('A4 keys added after creation are seen by signal consumers', () => {
  it('selectSignal() and computeds over getValue() update', () => {
    const store = new SessionStore();
    const query = new Query(store);
    const user = query.selectSignal((s) => s.user);
    const viaGetValue = computed(() => query.getValue().user);
    expect(user()).toBeUndefined();
    expect(viaGetValue()).toBeUndefined();

    store.update({ user: 'bob' });
    expect(user()).toBe('bob');
    expect(viaGetValue()).toBe('bob');

    store._setState({});
    expect(user()).toBeUndefined();
    expect('user' in store.getValue()).toBe(false);
  });
});

describe('A5 set() and the active key', () => {
  it('stores activeId even when the initial state has no active key', () => {
    const store = new ItemsStore();
    store.set([{ id: 1 }], { activeId: 1 });
    expect(store.getValue().active).toBe(1);
  });

  it('does not add an active key when no activeId is given', () => {
    const store = new ItemsStore();
    store.set([{ id: 1 }]);
    expect('active' in store.getValue()).toBe(false);
  });

  it('resets an active id that is not in the new collection (state with active)', () => {
    @StoreConfig({ name: 'parityAcross-active' })
    class ActiveStore extends EntityStore<any> {
      constructor() {
        super({ active: null });
      }
    }
    const store = new ActiveStore();
    store.set([{ id: 1 }, { id: 2 }], { activeId: 2 });
    store.set([{ id: 1 }]);
    expect(store.getValue().active).toBeNull();
  });
});

describe('A8 Store.getValue() keeps its reference until the next write', () => {
  it('on every NgRx layout', () => {
    @StoreConfig({ name: 'parityAcross-plain' })
    class PlainStore extends Store<any> {
      constructor() {
        super({ a: 1 });
      }
    }
    const store = new PlainStore();
    const value = store.getValue();
    expect(store.getValue()).toBe(value);
    store.update({ a: 2 });
    expect(store.getValue()).not.toBe(value);
    expect(store.getValue()).toEqual({ a: 2 });
  });
});

describe('Akita EntityStore operations do not let NgRx 19.0 freeze the state', () => {
  it('a non entity class instance stays unfrozen with an identity deepFreezeFn', () => {
    class Special {
      n = 1;
    }
    @StoreConfig({ name: 'parityAcross-nofreeze', deepFreezeFn: (o: any) => o })
    class NoFreezeStore extends EntityStore<any> {
      constructor() {
        super();
      }
    }
    const store = new NoFreezeStore();
    store._setState((s: any) => ({ ...s, special: new Special() }));
    store.add({ id: 1 });
    store.update(1, { title: 'a' });
    store.upsertMany([{ id: 2 }]);
    store.move(0, 1);
    store.remove(2);
    expect(Object.isFrozen(store.getValue().special)).toBe(false);
  });
});
