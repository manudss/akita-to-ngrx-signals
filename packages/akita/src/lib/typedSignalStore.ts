import type { EntityStore } from './entityStore';
import type { Query } from './query';
import type { QueryEntity } from './queryEntity';
import type { Store } from './store';
import { AkitaEntitySignalStore, AkitaSignalStore } from './types';

/** Typed signal store of a Store, EntityStore, Query or QueryEntity (a conditional type: overloads would pick the Store one). */
export type TypedSignalStore<T> = T extends EntityStore<infer S, infer E, any>
  ? AkitaEntitySignalStore<S, E>
  : T extends QueryEntity<infer S, infer E, any>
  ? AkitaEntitySignalStore<S, E>
  : T extends Store<infer S>
  ? AkitaSignalStore<S>
  : T extends Query<infer S>
  ? AkitaSignalStore<S>
  : any;

/**
 * The store's (or query's) NgRx SignalStore, typed with the state signals; an EntityStore adds `entityMap`,
 * `ids` and the `entities` array of `withEntities()`. Same object as `store.signalStore` (typed `any`, which
 * keeps the members added through `signalFeatures` reachable).
 *
 * @example
 *
 * typedSignalStore(todosStore).entities() // Todo[]
 * patchState(typedSignalStore(todosStore), addEntity(todo, todosStore.entityConfig))
 */
export function typedSignalStore<T extends Store<any> | Query<any>>(storeOrQuery: T): TypedSignalStore<T>;
export function typedSignalStore(storeOrQuery: Store<any> | Query<any>): any {
  return storeOrQuery.signalStore;
}
