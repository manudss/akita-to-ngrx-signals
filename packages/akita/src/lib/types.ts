import { SortByOptions } from './queryConfig';
import { BehaviorSubject, Observable } from 'rxjs';
import { QueryEntity } from './queryEntity';
import type { Signal } from '@angular/core';
import type { DeepSignal, WritableStateSource } from '@ngrx/signals';
import type { EntityId, EntityMap } from '@ngrx/signals/entities';

export interface HashMap<T> {
  [id: string]: T;
}

export interface EntityState<E = any, IDType = any> {
  entities?: HashMap<E>;
  ids?: IDType[];
  loading?: boolean;
  error?: any;
  active?: IDType | IDType[] | null;
  [key: string]: any;
}

export interface Entities<E> {
  entities: HashMap<E>;
  ids: ID[];
}

export interface ActiveState<T = ID> {
  active: T | null;
}

export interface MultiActiveState<T = ID> {
  active: T[];
}

export interface SelectOptions<E> extends SortByOptions<E> {
  asObject?: boolean;
  filterBy?: ((entity: E, index?: number) => boolean) | ((entity: E, index?: number) => boolean)[] | undefined;
  limitTo?: number;
}

export type StateWithActive<State> = State & (ActiveState | MultiActiveState);
export type UpdateStateCallback<State, NewState extends Partial<State> = Partial<State>> = (state: State) => NewState | void;
export type UpsertStateCallback<State, NewState extends Partial<State> = Partial<State>> = (state: State | {}) => NewState;
export type CreateStateCallback<State, NewState extends Partial<State>, IDType> = (id: IDType, newState: NewState) => State;
export type UpdateEntityPredicate<E> = (entity: E) => boolean;
export type ID = number | string;
export type IDS = ID | ID[];
export type PreAddEntity<Entity> = (entity: Entity) => Entity;
export type PreUpdateEntity<Entity> = (prevEntity: Entity, nextEntity: Entity) => Entity;

export type StoreCache = {
  active: BehaviorSubject<boolean>;
  ttl: number;
};
export type ArrayProperties<T> = { [K in keyof T]: T[K] extends any[] ? K : never }[keyof T];
export type ItemPredicate<Item = any> = (item: Item, index?: number) => boolean;
export type MaybeAsync<T = any> = Promise<T> | Observable<T> | T;
export type EntityUICreateFn<EntityUI = any, Entity = any> = EntityUI | ((entity: Entity) => EntityUI);
export type Constructor<T = any> = new (...args: any[]) => T;
export type OrArray<Type> = Type | Type[];
export type getEntityType<S> = S extends EntityState<infer I> ? I : never;
export type getIDType<S> = S extends EntityState<any, infer I> ? I : never;
export type getQueryEntityState<T extends QueryEntity<any>> = T extends QueryEntity<infer S> ? S : never;

export type ArrayFuncs = ((...a: any[]) => any)[];
export type ReturnTypes<T extends ArrayFuncs> = { [P in keyof T]: T[P] extends (...a: any[]) => infer R ? R : never };

type IsAny<T> = 0 extends 1 & T ? true : false;

/** NgRx state signals of the Akita state keys (`entities` and `ids` are typed by the EntityStore variant). */
export type AkitaStateSignals<S> = {
  readonly [K in keyof S as string extends K ? never : number extends K ? never : K extends 'entities' | 'ids' ? never : K]-?: DeepSignal<S[K]>;
};

/** Type returned by `typedSignalStore(store)`: the state signals of S and the state source used by `patchState`. Members added through `signalFeatures` are not included. */
export type AkitaSignalStore<S extends object> = IsAny<S> extends true ? any : WritableStateSource<S> & AkitaStateSignals<S>;

/** NgRx state behind an EntityStore: `entities` and `ids` are replaced by the `withEntities()` slices. */
export type AkitaEntitySignalState<S extends object, E> = Omit<S, 'entities' | 'ids'> & { entityMap: EntityMap<E>; ids: EntityId[] };

/** Type returned by `typedSignalStore(entityStore)`: the state signals plus `entityMap`, `ids` and the `entities` computed of `withEntities()`. */
export type AkitaEntitySignalStore<S extends object, E> = IsAny<S> extends true
  ? any
  : WritableStateSource<AkitaEntitySignalState<S, E>> &
      AkitaStateSignals<S> & {
        readonly entityMap: Signal<EntityMap<E>>;
        readonly ids: Signal<EntityId[]>;
        readonly entities: Signal<E[]>;
      };

/** Config for the `@ngrx/signals/entities` updaters, e.g. `patchState(store.signalStore, addEntity(e, store.entityConfig))`. */
export type AkitaEntityConfig<E> = {
  entity: E;
  /** Method syntax (bivariant): an EntityStore of a subtype stays assignable to one of its base type. */
  selectId(entity: E): EntityId;
};
