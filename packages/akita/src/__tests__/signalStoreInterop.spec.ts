import { patchState } from '@ngrx/signals';
import { EntityStore, EntityState, Query, QueryEntity, Store, StoreConfig } from '../index';

interface Todo {
  id: number;
  title: string;
}
interface TodosState extends EntityState<Todo> {
  filter: string;
}

@StoreConfig({ name: 'interop-todos' })
class TodosStore extends EntityStore<TodosState> {
  constructor() {
    super({ filter: 'all' });
  }
}

@StoreConfig({ name: 'interop-session' })
class SessionStore extends Store<{ token: string; user: string }> {
  constructor() {
    super({ token: '', user: 'anon' });
  }
}

describe('Akita API and signal store share one state', () => {
  it('direct patchState on the signal store is seen by Akita selects and getValue', () => {
    const store = new SessionStore();
    const query = new Query(store);
    const values: string[] = [];
    query.select((s) => s.token).subscribe((t) => values.push(t));
    patchState(store.signalStore, { token: 'abc' });
    expect(values).toEqual(['', 'abc']);
    expect(store.getValue().token).toBe('abc');
    expect(store.signalStore.token()).toBe('abc');
  });

  it('Akita update is visible as a signal', () => {
    const store = new SessionStore();
    store.update({ user: 'bob' });
    expect(store.signalStore.user()).toBe('bob');
  });

  it('entities added through Akita are in the ngrx entity signals, and the other way round', () => {
    const store = new TodosStore();
    const query = new QueryEntity(store);
    store.add({ id: 1, title: 'a' });
    expect(store.signalStore.ids()).toEqual([1]);
    expect(store.signalStore.entityMap()[1]).toEqual({ id: 1, title: 'a' });
    const seen: number[] = [];
    query.selectCount().subscribe((c) => seen.push(c));
    patchState(store.signalStore, { entityMap: { 1: { id: 1, title: 'a' }, 2: { id: 2, title: 'b' } }, ids: [1, 2] });
    expect(seen).toEqual([1, 2]);
    expect(query.getAll().map((t) => t.id)).toEqual([1, 2]);
  });
});
