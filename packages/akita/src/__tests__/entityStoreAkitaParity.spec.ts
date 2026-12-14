/**
 * Akita parity of the EntityStore/Store bridge (review findings A1-A9) and direct use of the
 * SignalStore with entities (C1, C3). Version-sensitive cases are in parityAcrossNgrx.spec.ts.
 */
import { computed, Injector } from '@angular/core';
import { patchState, watchState, withHooks } from '@ngrx/signals';
import { addEntity, removeEntities, removeEntity, setAllEntities, updateEntity } from '@ngrx/signals/entities';
import { EntityAction, EntityActions } from '../lib/entityActions';
import { EntityStore } from '../lib/entityStore';
import { Query } from '../lib/query';
import { QueryEntity } from '../lib/queryEntity';
import { Store } from '../lib/store';
import { StoreConfig } from '../lib/storeConfig';

interface Item {
  id: number;
  title?: string;
  extra?: string;
}

class ItemModel {
  id: number;
  title?: string;
  constructor(params: Partial<ItemModel>) {
    Object.assign(this, params);
  }
  get label() {
    return `#${this.id}`;
  }
}

interface Doc {
  _id: number;
  title: string;
}

@StoreConfig({ name: 'parity-items' })
class ItemsStore extends EntityStore<any, Item> {
  constructor(initial: any = {}) {
    super(initial);
  }
}

@StoreConfig({ name: 'parity-docs', idKey: '_id' })
class DocsStore extends EntityStore<any, Doc> {
  constructor() {
    super();
  }
}

@StoreConfig({ name: 'parity-plain' })
class PlainStore extends Store<any> {
  constructor(initial: any = { a: 1 }) {
    super(initial);
  }
}

function actionsOf(store: EntityStore<any, any>) {
  const actions: EntityAction<any>[] = [];
  store.selectEntityAction$.subscribe((a) => actions.push(a));
  return actions;
}

describe('A1 upsertMany with a custom idKey', () => {
  it('updates the entity under its own id', () => {
    const store = new DocsStore();
    const query = new QueryEntity(store);
    store.add({ _id: 1, title: 'a' });
    store.upsertMany([{ _id: 1, title: 'b' }]);
    expect(query.getEntity(1)).toEqual({ _id: 1, title: 'b' });
    expect(Object.keys(store.getValue().entities)).toEqual(['1']);
    expect(store.signalStore.ids()).toEqual([1]);
    expect(query.getAll()).toEqual([{ _id: 1, title: 'b' }]);
  });
});

describe('A2 upsertMany replaces the entity with the hook result', () => {
  it('keeps class instances (baseClass)', () => {
    const store = new ItemsStore();
    store.add({ id: 1, title: 'a' });
    store.upsertMany(
      [
        { id: 1, title: 'b' },
        { id: 2, title: 'c' },
      ],
      { baseClass: ItemModel }
    );
    const value = store.getValue().entities;
    expect(value[1]).toBeInstanceOf(ItemModel);
    expect(value[1].title).toBe('b');
    expect(value[2]).toBeInstanceOf(ItemModel);
    expect(store.getValue().ids).toEqual([1, 2]);
  });

  it('drops the props removed by akitaPreUpdateEntity', () => {
    @StoreConfig({ name: 'parity-hook' })
    class HookStore extends EntityStore<any, Item> {
      akitaPreUpdateEntity(_: Item, next: Item) {
        const { extra, ...rest } = next;
        return rest as Item;
      }
    }
    const store = new HookStore();
    store.add({ id: 1, title: 'a', extra: 'x' });
    store.upsertMany([{ id: 1, title: 'b' }]);
    expect(store.getValue().entities[1]).toEqual({ id: 1, title: 'b' });
  });

  it('keeps the ids order: updated in place, added appended', () => {
    const store = new ItemsStore();
    store.add([{ id: 1 }, { id: 2 }]);
    store.upsertMany([{ id: 3 }, { id: 1, title: 'x' }], { loading: true });
    expect(store.getValue().ids).toEqual([1, 2, 3]);
    expect(store.getValue().loading).toBe(true);
  });
});

describe('A3 non entity writes keep the entity references', () => {
  it('setLoading/setError/setActive/update(state) do not rebuild entityMap and ids', () => {
    const store = new ItemsStore({ active: null });
    const query = new QueryEntity(store);
    store.set([{ id: 1 }, { id: 2 }]);
    const emitted = { all: 0, entities: 0, ids: 0 };
    query.selectAll().subscribe(() => emitted.all++);
    query.select((s) => s.entities).subscribe(() => emitted.entities++);
    query.select('ids').subscribe(() => emitted.ids++);
    let runs = 0;
    const entities = computed(() => {
      runs++;
      return store.signalStore.entities();
    });
    const before = entities();
    const map = store.signalStore.entityMap();
    const ids = store.signalStore.ids();

    store.setLoading(true);
    store.setError('boom');
    store.setActive(1);
    store.update({ filter: 'x' });

    expect(entities()).toBe(before);
    expect(runs).toBe(1);
    expect(store.signalStore.entityMap()).toBe(map);
    expect(store.signalStore.ids()).toBe(ids);
    expect(emitted).toEqual({ all: 1, entities: 1, ids: 1 });
  });

  it('addActive/removeActive keep them too', () => {
    const store = new ItemsStore({ active: [] });
    store.set([{ id: 1 }, { id: 2 }]);
    const ids = store.signalStore.ids();
    store.addActive([1, 2]);
    store.removeActive(1);
    expect(store.signalStore.ids()).toBe(ids);
    expect(store.getValue().active).toEqual([2]);
  });
});

describe('A6 Store.update() does not freeze the caller objects', () => {
  it('as in Akita (object form of _setState)', () => {
    const store = new PlainStore();
    const nested = { x: 1 };
    store.update({ nested });
    expect(store.getValue().nested).toBe(nested);
    expect(Object.isFrozen(nested)).toBe(false);
  });

  it('the callback form of _setState still freezes in dev', () => {
    const store = new PlainStore();
    store._setState((s: any) => ({ ...s, nested: { x: 1 } }));
    expect(Object.isFrozen(store.getValue().nested)).toBe(true);
  });
});

describe('A7 add() checks the hashmap before akitaPreAddEntity', () => {
  it('runs the hook only for new entities', () => {
    const seen: number[] = [];
    @StoreConfig({ name: 'parity-preadd' })
    class PreAddStore extends EntityStore<any, Item> {
      akitaPreAddEntity(entity: Item) {
        seen.push(entity.id);
        return entity;
      }
    }
    const store = new PreAddStore();
    store.add({ id: 1 });
    store.add([{ id: 1 }, { id: 2 }]);
    expect(seen).toEqual([1, 2]);
    expect(store.getValue().ids).toEqual([1, 2]);
  });

  it('an id given as a string matches the existing numeric id (hashmap lookup)', () => {
    const store = new ItemsStore();
    store.add({ id: 1, title: 'a' });
    const actions = actionsOf(store);
    store.add({ id: '1', title: 'b' } as any);
    expect(actions).toEqual([]);
    expect(store.getValue().ids).toEqual([1]);
    expect(store.getValue().entities[1].title).toBe('a');
  });
});

describe('A8 getValue() keeps its reference until the next write', () => {
  it('EntityStore and Store', () => {
    const store = new ItemsStore();
    const plain = new PlainStore();
    expect(store.getValue()).toBe(store.getValue());
    expect(plain.getValue()).toBe(plain.getValue());
    const before = store.getValue();
    store.add({ id: 1 });
    expect(store.getValue()).not.toBe(before);
    expect(store.getValue()).toBe(store.getValue());
  });

  it('sees direct patchState writes and stays reactive in computeds', () => {
    const store = new ItemsStore();
    const query = new QueryEntity(store);
    const loading = computed(() => query.getValue().loading);
    const count = computed(() => query.getValue().ids.length);
    expect(loading()).toBe(true);
    store.setLoading(false);
    expect(loading()).toBe(false);
    patchState(store.signalStore, { loading: true });
    expect(store.getValue().loading).toBe(true);
    expect(loading()).toBe(true);
    patchState(store.signalStore, addEntity({ id: 7 }, store.entityConfig));
    expect(count()).toBe(1);
  });

  it('Query.getValue() is the store value', () => {
    const plain = new PlainStore();
    const query = new Query(plain);
    expect(query.getValue()).toBe(plain.getValue());
  });
});

describe('A9 replace() of an unknown id', () => {
  it('writes the hashmap only, as Akita', () => {
    const store = new ItemsStore();
    const query = new QueryEntity(store);
    store.add({ id: 1, title: 'a' });
    store.replace(1, { title: 'b' });
    store.replace(99, { title: 'x' });
    expect(store.getValue().ids).toEqual([1]);
    expect(store.getValue().entities[1]).toEqual({ id: 1, title: 'b' });
    expect(store.getValue().entities[99]).toEqual({ id: 99, title: 'x' });
    expect(query.getAll()).toEqual([{ id: 1, title: 'b' }]);
    expect(query.hasEntity(99)).toBe(true);
    expect(store.signalStore.entities()).toEqual([{ id: 1, title: 'b' }]);
  });
});

describe('C1 entityConfig for the NgRx entity updaters', () => {
  it('works with a custom idKey', () => {
    const store = new DocsStore();
    const query = new QueryEntity(store);
    expect(query.entityConfig).toBe(store.entityConfig);
    expect(store.entityConfig.selectId({ _id: 3, title: '' })).toBe(3);

    patchState(store.signalStore, addEntity({ _id: 5, title: 'a' }, store.entityConfig));
    expect(query.getEntity(5)).toEqual({ _id: 5, title: 'a' });

    patchState(store.signalStore, updateEntity({ id: 5, changes: { title: 'b' } }, store.entityConfig));
    expect(query.getEntity(5)).toEqual({ _id: 5, title: 'b' });
    expect(store.getValue().ids).toEqual([5]);

    patchState(store.signalStore, removeEntity(5));
    expect(query.getCount()).toBe(0);
  });
});

describe('C3 direct NgRx entity writes keep the Akita side effects', () => {
  it('emits Add/Update/Remove entity actions', () => {
    const store = new ItemsStore();
    const actions = actionsOf(store);
    const cfg = store.entityConfig;
    patchState(store.signalStore, addEntity({ id: 1, title: 'a' }, cfg));
    patchState(store.signalStore, updateEntity({ id: 1, changes: { title: 'b' } }, cfg));
    patchState(store.signalStore, removeEntity(1));
    expect(actions).toEqual([
      { type: EntityActions.Add, ids: [1] },
      { type: EntityActions.Update, ids: [1] },
      { type: EntityActions.Remove, ids: [1] },
    ]);
  });

  it('setAllEntities: removed, added and updated ids', () => {
    const store = new ItemsStore();
    store.add([{ id: 1 }, { id: 2 }]);
    const actions = actionsOf(store);
    patchState(store.signalStore, setAllEntities([{ id: 2, title: 'x' }, { id: 3 }], store.entityConfig));
    expect(actions).toEqual([
      { type: EntityActions.Remove, ids: [1] },
      { type: EntityActions.Add, ids: [3] },
      { type: EntityActions.Update, ids: [2] },
    ]);
  });

  it('does not emit twice for Akita operations', () => {
    const store = new ItemsStore();
    const actions = actionsOf(store);
    store.add({ id: 1 });
    store.update(1, { title: 'b' });
    store.upsertMany([{ id: 1 }, { id: 2 }]);
    store.remove(2);
    store.set([{ id: 4 }]);
    expect(actions.map((a) => a.type)).toEqual([EntityActions.Add, EntityActions.Update, EntityActions.Update, EntityActions.Add, EntityActions.Remove, EntityActions.Set]);
  });

  it('a non entity direct write emits no entity action', () => {
    const store = new ItemsStore();
    store.add({ id: 1 });
    const actions = actionsOf(store);
    patchState(store.signalStore, { loading: false });
    expect(actions).toEqual([]);
  });

  it('resets the active entity when it is removed (single active)', () => {
    const store = new ItemsStore({ active: null });
    store.add([{ id: 1 }, { id: 2 }]);
    store.setActive(1);
    const query = new QueryEntity(store);
    const notified: any[] = [];
    query.select((s) => s.active).subscribe((a) => notified.push(a));
    patchState(store.signalStore, removeEntity(2));
    expect(store.getValue().active).toBe(1);
    patchState(store.signalStore, removeEntity(1));
    expect(store.getValue().active).toBeNull();
    expect(store.signalStore.active()).toBeNull();
    expect(notified).toEqual([1, null]);
  });

  it('resets the active entities when they are removed (multi active)', () => {
    const store = new ItemsStore({ active: [] });
    store.add([{ id: 1 }, { id: 2 }, { id: 3 }]);
    store.setActive([1, 2]);
    patchState(store.signalStore, removeEntities([2, 3]));
    expect(store.getValue().active).toEqual([1]);
  });

  it('one Akita notification per direct write (active reset included)', () => {
    const store = new ItemsStore({ active: null });
    store.add([{ id: 1 }]);
    store.setActive(1);
    const query = new QueryEntity(store);
    let emissions = 0;
    query.select().subscribe(() => emissions++);
    patchState(store.signalStore, removeEntity(1));
    expect(emissions).toBe(2);
  });

  it('watchers added by signalFeatures run after the Akita one: they never see a dangling active', () => {
    const seen: { active: any; ids: any[] }[] = [];
    @StoreConfig({
      name: 'parity-watch-order',
      signalFeatures: [
        withHooks({
          onInit(store: any) {
            watchState(store, (s: any) => seen.push({ active: s.active, ids: s.ids }), { injector: Injector.create({ providers: [] }) });
          },
        }),
      ],
    })
    class WatchedStore extends EntityStore<any, Item> {
      constructor() {
        super({ active: null });
      }
    }
    const store = new WatchedStore();
    store.add([{ id: 1 }, { id: 2 }]);
    store.setActive(1);
    let emissions = 0;
    new QueryEntity(store).select().subscribe(() => emissions++);
    seen.length = 0;
    patchState(store.signalStore, removeEntity(1));
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((s) => s.active === null || s.ids.includes(s.active))).toBe(true);
    expect(seen[seen.length - 1]).toEqual({ active: null, ids: [2] });
    expect(emissions).toBe(2);
  });

  it('syncs the UI store', () => {
    const store = new ItemsStore();
    store.createUIStore().setInitialEntityState({ open: false });
    patchState(store.signalStore, addEntity({ id: 1 }, store.entityConfig));
    expect(store.ui.getValue().entities[1]).toEqual({ id: 1, open: false });
    patchState(store.signalStore, removeEntity(1));
    expect(store.ui.getValue().ids).toEqual([]);
  });

  it('freezes added and updated entities in dev mode', () => {
    const store = new ItemsStore();
    patchState(store.signalStore, addEntity({ id: 1, title: 'a' }, store.entityConfig));
    expect(Object.isFrozen(store.getValue().entities[1])).toBe(true);
    patchState(store.signalStore, updateEntity({ id: 1, changes: { title: 'b' } }, store.entityConfig));
    expect(Object.isFrozen(store.getValue().entities[1])).toBe(true);
  });
});
