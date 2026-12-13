/**
 * C2: `typedSignalStore(store)` is the signal store typed with the state signals; `store.signalStore` stays `any`.
 * Jest does not type check (isolatedModules): the type assertions below are checked by tsc
 * (also with --strict --noPropertyAccessFromIndexSignature); an unused @ts-expect-error is an error.
 */
import { Signal } from '@angular/core';
import { patchState, withMethods } from '@ngrx/signals';
import { addEntity, EntityId, EntityMap, updateEntity } from '@ngrx/signals/entities';
import { EntityState, EntityStore, Query, QueryEntity, Store, StoreConfig, typedSignalStore } from '../index';

interface Session {
  token: string;
  user: { name: string };
}

interface Todo {
  todoId: number;
  title: string;
}

interface TodosState extends EntityState<Todo, number> {
  filter: string;
}

@StoreConfig({ name: 'types-session' })
class SessionStore extends Store<Session> {
  constructor() {
    super(
      { token: '', user: { name: 'anon' } },
      {
        signalFeatures: [
          withMethods((store) => ({
            clear: () => patchState(store, { token: '' }),
          })),
        ],
      }
    );
  }
}

@StoreConfig({ name: 'types-todos', idKey: 'todoId' })
class TodosStore extends EntityStore<TodosState> {
  constructor() {
    super({ filter: 'all' });
  }
}

const is = <T>(value: T) => value;

describe('typed signal store', () => {
  it('Store: state signals of S', () => {
    const store = new SessionStore();
    const token: string = typedSignalStore(store).token();
    const name: string = typedSignalStore(store).user.name();
    // @ts-expect-error token is a string signal
    const wrong: number = typedSignalStore(store).token();
    // @ts-expect-error patchState is type checked against the state
    patchState(typedSignalStore(store), { token: 1 });
    patchState(typedSignalStore(store), { token: 'abc' });
    expect([token, name, wrong]).toEqual(['', 'anon', '']);
    expect(typedSignalStore(new Query(store)).token()).toBe('abc');
    expect(typedSignalStore(store)).toBe(store.signalStore);
  });

  it('EntityStore: entityMap, ids, entities and the other state signals', () => {
    const store = new TodosStore();
    patchState(typedSignalStore(store), addEntity({ todoId: 1, title: 'a' }, store.entityConfig));
    patchState(typedSignalStore(store), updateEntity({ id: 1, changes: { title: 'a' } }, store.entityConfig));
    const map: EntityMap<Todo> = typedSignalStore(store).entityMap();
    const ids: EntityId[] = typedSignalStore(store).ids();
    const todos: Todo[] = typedSignalStore(store).entities();
    const filter: string = typedSignalStore(store).filter();
    // @ts-expect-error entities is the NgRx array, not the Akita hashmap
    const asMap: Record<string, Todo> & { length: undefined } = typedSignalStore(store).entities();
    is<Signal<Todo[]>>(typedSignalStore(new QueryEntity(store)).entities);
    expect([map[1].title, ids, todos.length, filter, asMap.length]).toEqual(['a', [1], 1, 'all', 1]);
  });

  it('stays compatible: an EntityStore is a Store, Store<any> is a Store<S>, signalStore is any (signalFeatures members)', () => {
    const store = new TodosStore();
    const asStore: Store<TodosState> = store;
    const untyped: Store = store;
    const back: Store<Session> = untyped;
    class SessionQuery extends Query<Session> {
      constructor(s: Store) {
        super(s);
      }
    }
    expect(new SessionQuery(new SessionStore()).getValue().token).toBe('');
    expect(back).toBe(store);
    const session = new SessionStore();
    session.signalStore.clear();
    new Query(session).signalStore.token();
    const fromAny: number = store.signalStore.ids().length;
    expect(asStore).toBe(store);
    expect(fromAny).toBe(0);
  });
});
