/**
 * C2: `store.typedSignalStore` is the signal store typed with the state signals; `store.signalStore` stays `any`.
 * Jest does not type check (isolatedModules): the type assertions below are checked by tsc
 * (also with --strict --noPropertyAccessFromIndexSignature); an unused @ts-expect-error is an error.
 */
import { Signal } from '@angular/core';
import { patchState, withMethods } from '@ngrx/signals';
import { addEntity, EntityId, EntityMap } from '@ngrx/signals/entities';
import { EntityState, EntityStore, Query, QueryEntity, Store, StoreConfig } from '../index';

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
    const token: string = store.typedSignalStore.token();
    const name: string = store.typedSignalStore.user.name();
    // @ts-expect-error token is a string signal
    const wrong: number = store.typedSignalStore.token();
    patchState(store.typedSignalStore, { token: 'abc' });
    expect([token, name, wrong]).toEqual(['', 'anon', '']);
    expect(new Query(store).typedSignalStore.token()).toBe('abc');
    expect(store.typedSignalStore).toBe(store.signalStore);
  });

  it('EntityStore: entityMap, ids, entities and the other state signals', () => {
    const store = new TodosStore();
    patchState(store.typedSignalStore, addEntity({ todoId: 1, title: 'a' }, store.entityConfig));
    const map: EntityMap<Todo> = store.typedSignalStore.entityMap();
    const ids: EntityId[] = store.typedSignalStore.ids();
    const todos: Todo[] = store.typedSignalStore.entities();
    const filter: string = store.typedSignalStore.filter();
    // @ts-expect-error entities is the NgRx array, not the Akita hashmap
    const asMap: Record<string, Todo> & { length: undefined } = store.typedSignalStore.entities();
    is<Signal<Todo[]>>(new QueryEntity(store).typedSignalStore.entities);
    expect([map[1].title, ids, todos.length, filter, asMap.length]).toEqual(['a', [1], 1, 'all', 1]);
  });

  it('stays compatible: an EntityStore is a Store, signalStore is any (signalFeatures members)', () => {
    const store = new TodosStore();
    const asStore: Store<TodosState> = store;
    const session = new SessionStore();
    session.signalStore.clear();
    new Query(session).signalStore.token();
    const fromAny: number = store.signalStore.ids().length;
    expect(asStore).toBe(store);
    expect(fromAny).toBe(0);
  });
});
