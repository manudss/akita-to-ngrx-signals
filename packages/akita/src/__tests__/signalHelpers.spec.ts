import { patchState } from '@ngrx/signals';
import { withMethods } from '@ngrx/signals';
import { EntityStore, Query, QueryEntity, Store, StoreConfig } from '..';

@StoreConfig({ name: 'sigHelpers', signalFeatures: [withMethods(() => ({ hello: () => 'hi' }))] })
class CounterStore extends Store<{ count: number }> {
  constructor() {
    super({ count: 0 });
  }
}

@StoreConfig({ name: 'sigEntities' })
class ItemsStore extends EntityStore<any, any> {}

describe('signal helpers', () => {
  it('selectSignal follows store updates and direct signal writes', () => {
    const store = new CounterStore();
    const query = new Query(store);
    const count = query.selectSignal((s) => s.count);
    expect(count()).toBe(0);
    store.update({ count: 1 });
    expect(count()).toBe(1);
    patchState(query.signalStore as any, { count: 2 });
    expect(count()).toBe(2);
  });

  it('custom signal features are added to the signal store', () => {
    const store = new CounterStore();
    expect((store.signalStore as any).hello()).toBe('hi');
  });

  it('entity signals', () => {
    const store = new ItemsStore();
    const query = new QueryEntity<any>(store);
    const all = query.selectAllSignal();
    const one = query.selectEntitySignal(1);
    const n = query.selectCountSignal();
    expect(n()).toBe(0);
    store.add({ id: 1, title: 'a' });
    expect(all().length).toBe(1);
    expect(one().title).toBe('a');
    expect(n()).toBe(1);
    store.update(1, { title: 'b' });
    expect(one().title).toBe('b');
  });
});
