import { BehaviorSubject, distinctUntilChanged, Observable, Subject, Subscription } from 'rxjs';
import { computed, DestroyRef, inject, Injector, Signal, signal } from '@angular/core';
import { currentAction, resetCustomAction, setAction, StoreSnapshotAction } from './actions';
import { getAkitaConfig, getGlobalProducerFn } from './config';
import { deepFreeze } from './deepFreeze';
import { dispatchAdded, dispatchDeleted, dispatchUpdate } from './dispatchers';
import { isDev, __DEV__ } from './env';
import { assertStoreHasName } from './errors';
import { isDefined } from './isDefined';
import { isFunction } from './isFunction';
import { isPlainObject } from './isPlainObject';
import { isBrowser } from './root';
import { configKey, StoreConfigOptions, UpdatableStoreConfigOptions } from './storeConfig';
import { __stores__ } from './stores';
import { commit, isTransactionInProcess } from './transaction';
import { StoreCache, UpdateStateCallback } from './types';
import { getState, signalStore, watchState, withHooks, withState } from '@ngrx/signals';
import { replaceState } from './stateSource';

interface StoreSnapshot<S> {
  state: S;
  action?: StoreSnapshotAction;
}

export type SignalStoreInstance = any;

/**
 *
 * Store for managing any type of data
 *
 * @example
 *
 * export interface SessionState {
 *   token: string;
 *   userDetails: UserDetails
 * }
 *
 * export function createInitialState(): SessionState {
 *  return {
 *    token: '',
 *    userDetails: null
 *  };
 * }
 *
 * @StoreConfig({ name: 'session' })
 * export class SessionStore extends Store<SessionState> {
 *   constructor() {
 *    super(createInitialState());
 *   }
 * }
 */
export class Store<S extends object = any> {
  /**
   * The underlying NgRx SignalStore (typed `any`, so members added through `signalFeatures` are reachable).
   * `typedSignalStore(store)` returns it typed with the state signals.
   */
  get signalStore(): SignalStoreInstance {
    return this._signalStore;
  }
  /** Notification stream only: the state itself always lives in the signal store. */
  private changes$ = new Subject<StoreSnapshotAction | undefined>();
  private watcher?: { destroy(): void };
  private stopWatching?: () => void;
  private inTransaction = false;
  private batchDepth = 0;
  private pendingChange = false;
  private withAction = true;
  /** Bumped on every write to the signal store (Akita or direct), so `_value()` is memoized between writes. */
  private stateVersion = signal(0);
  private valueSignal?: Signal<S>;

  /** @internal whether the next notification carries the current Akita action */
  protected _setStateFlag(withAction: boolean) {
    this.withAction = withAction;
  }
  private _initialState: S;
  protected _signalStore: SignalStoreInstance; // internal

  protected cache: StoreCache = {
    active: new BehaviorSubject<boolean>(false),
    ttl: null,
  };

  constructor(initialState: Partial<S>, protected options: Partial<StoreConfigOptions> = {}) {
    this.onInit(initialState as S);
  }

  /**
   *  Set the loading state
   *
   *  @example
   *
   *  store.setLoading(true)
   *
   */
  setLoading(loading = false) {
    if (loading !== (this._value() as S & { loading: boolean }).loading) {
      isDev() && setAction('Set Loading');
      this._setState((state) => ({ ...state, loading } as S & { loading: boolean }));
    }
  }

  /**
   *
   * Set whether the data is cached
   *
   * @example
   *
   * store.setHasCache(true)
   * store.setHasCache(false)
   * store.setHasCache(true, { restartTTL: true })
   *
   */
  setHasCache(hasCache: boolean, options: { restartTTL: boolean } = { restartTTL: false }) {
    if (hasCache !== this.cache.active.value) {
      this.cache.active.next(hasCache);
    }

    if (options.restartTTL) {
      const ttlConfig = this.getCacheTTL();
      if (ttlConfig) {
        if (this.cache.ttl !== null) {
          clearTimeout(this.cache.ttl);
        }
        this.cache.ttl = <any>setTimeout(() => this.setHasCache(false), ttlConfig);
      }
    }
  }

  /**
   *
   * Sometimes we need to access the store value from a store
   *
   * @example middleware
   *
   */
  getValue(): S {
    return this._value();
  }

  /**
   *  Set the error state
   *
   *  @example
   *
   *  store.setError({text: 'unable to load data' })
   *
   */
  setError<T>(error: T) {
    if (error !== (this._value() as S & { error: any }).error) {
      isDev() && setAction('Set Error');
      this._setState((state) => ({ ...state, error } as S & { error: any }));
    }
  }

  // @internal
  _select<R>(project: (store: S) => R): Observable<R> {
    return new Observable<R>((subscriber) => {
      subscriber.next(project(this._value()));
      const sub: Subscription = this.changes$.subscribe({
        next: () => subscriber.next(project(this._value())),
        complete: () => subscriber.complete(),
      });
      return sub;
    }).pipe(distinctUntilChanged());
  }

  /**
   * The Akita state. As in Akita, the same reference is returned until the next write. Reading it in a
   * signal computed or effect tracks the signal store, including keys added later.
   * @internal
   */
  _value(): S {
    if (!this.watcher) {
      // No write notification anymore (destroyed): do not cache.
      return this._readState();
    }
    if (!this.valueSignal) {
      this.valueSignal = computed(() => {
        this.stateVersion();
        return this._readState();
      });
    }
    return this.valueSignal();
  }

  /**
   * Builds the Akita state from the signal store (not memoized).
   * @internal
   */
  protected _readState(): S {
    const sigState = getState(this._signalStore) as any;
    // Unwrap class instances stored under __classInstance__ key
    if (sigState && '__classInstance__' in sigState) {
      return sigState.__classInstance__ as S;
    }
    return sigState as S;
  }

  // @internal
  _cache(): BehaviorSubject<boolean> {
    return this.cache.active;
  }

  // @internal
  get config(): StoreConfigOptions {
    return this.constructor[configKey] || {};
  }

  // @internal
  get storeName() {
    return (this.config as StoreConfigOptions & { storeName: string }).storeName || (this.options as StoreConfigOptions & { storeName: string }).storeName || this.options.name;
  }

  // @internal
  get deepFreeze() {
    return this.config.deepFreezeFn || this.options.deepFreezeFn || deepFreeze;
  }

  // @internal
  get cacheConfig() {
    return this.config.cache || this.options.cache;
  }

  get _producerFn() {
    return this.config.producerFn || this.options.producerFn || getGlobalProducerFn();
  }

  // @internal
  get resettable() {
    return isDefined(this.config.resettable) ? this.config.resettable : this.options.resettable;
  }

  // @internal
  _setState(newState: ((state: Readonly<S>) => S) | S, _dispatchAction = true) {
    let stateToUpdate: S;
    if (isFunction(newState)) {
      const _newState = newState(this._value());
      stateToUpdate = this._freezeInDev(_newState);
    } else {
      // The internal direct-object form deliberately bypasses Akita freezing, as in Akita.
      stateToUpdate = newState;
    }

    const stateForSignal = isPlainObject(stateToUpdate) ? stateToUpdate : { __classInstance__: stateToUpdate };
    this._setStateFlag(_dispatchAction);
    this._batch(() => replaceState(this._signalStore, stateForSignal));
  }

  /**
   * Groups several signal store writes into one Akita change notification.
   * @internal
   */
  protected _batch(mutate: () => void) {
    this.batchDepth++;
    try {
      mutate();
    } finally {
      this.batchDepth--;
      if (this.batchDepth === 0 && this.pendingChange) {
        this.flushChange();
      }
    }
  }

  /**
   *
   * Reset the current store back to the initial value
   *
   * @example
   *
   * store.reset()
   *
   */
  reset() {
    if (this.isResettable()) {
      isDev() && setAction('Reset');
      this._setState(() => Object.assign({}, this._initialState));
      this.setHasCache(false);
    }
  }

  /**
   *
   * Update the store's value. In dev mode, nested objects shared with the stored state can be frozen.
   *
   * @example
   *
   * this.store.update(state => {
   *   return {...}
   * })
   */
  update(stateCallback: UpdateStateCallback<S>);
  /**
   *
   * @example
   *
   *  this.store.update({ token: token })
   */
  update(state: Partial<S>);
  update(stateOrCallback: Partial<S> | UpdateStateCallback<S>) {
    isDev() && setAction('Update');

    let newState;
    const currentState = this._value();
    if (isFunction(stateOrCallback)) {
      newState = isFunction(this._producerFn) ? this._producerFn(currentState, stateOrCallback) : stateOrCallback(currentState);
    } else {
      newState = stateOrCallback;
    }

    const withHook = this.akitaPreUpdate(currentState, { ...currentState, ...newState } as S);
    const resolved = isPlainObject(currentState) ? withHook : new (currentState as any).constructor(withHook);
    this._commitUpdate(resolved);
  }

  /**
   * Akita writes the result of `update()` as is (object form of `_setState`): the caller's objects are not frozen.
   * @internal
   */
  protected _commitUpdate(state: S) {
    this._setState(state);
  }

  updateStoreConfig(newOptions: UpdatableStoreConfigOptions) {
    this.options = { ...this.options, ...newOptions };
  }

  // @internal

  akitaPreUpdate(_: Readonly<S>, nextState: Readonly<S>): S {
    return nextState;
  }

  /**
   *
   * Destroy the store
   *
   * @example
   *
   * store.destroy()
   *
   */
  destroy() {
    const hmrEnabled = isBrowser ? (window as any).hmrEnabled : false;
    if (!hmrEnabled && this === __stores__[this.storeName]) {
      delete __stores__[this.storeName];
      dispatchDeleted(this.storeName);
      this.setHasCache(false);
      this.cache.active.complete();
      this.stopWatching?.();
    }
  }

  private onInit(initialState: S) {
    initialState = this._freezeInDev(initialState);
    __stores__[this.storeName] = this;
    this._setupWatchState(initialState);

    dispatchAdded(this.storeName);
    if (this.isResettable()) {
      this._initialState = initialState;
    }
    isDev() && assertStoreHasName(this.storeName, this.constructor.name);
  }

  /**
   * Akita contract: in dev mode the state is frozen by the store's deepFreeze function (the default one,
   * or the `deepFreezeFn` of the store config, which replaces it, an identity function turns it off).
   * @ngrx/signals only freezes plain objects (and since 19.1 not even after a patch), so class
   * instances are frozen here, not by ngrx.
   * @internal
   */
  protected _freezeInDev<T>(state: T): T {
    if (!__DEV__ || state === null || typeof state !== 'object') {
      return state;
    }
    return this.deepFreeze(state);
  }

  private createSignalStores(initialState: S, registerWatcher: (store: object) => void) {
    const signalInitialState = this._filterInitialStateForSignalStore(initialState);
    const storeArgs: unknown[] = [
      { providedIn: null, protectedState: false },
      withState<any>(signalInitialState),
      // First onInit hook: the Akita watcher is registered before any watcher of the signalFeatures, so it
      // runs first and its corrections (e.g. active reset) are made before other watchers see the state.
      withHooks({ onInit: (store) => registerWatcher(store) }),
      ...this.withAdditionalSignalStoreConfig(),
      ...(this.config.signalFeatures || (this.options as any)?.signalFeatures || []),
    ];
    const newStore = (signalStore as Function).apply(null, storeArgs);
    this._signalStore = new newStore();
  }

  /**
   * Creates the signal store. Every write to it (ours or a direct patchState on `signalStore`) reaches
   * the watcher, which turns it into one Akita change notification.
   */
  private _setupWatchState(initialState: S) {
    let injector: Injector;
    let destroyRef: DestroyRef | undefined;
    let ownedInjector: ReturnType<typeof Injector.create> | undefined;
    try {
      injector = inject(Injector);
      destroyRef = inject(DestroyRef);
    } catch (error) {
      // Angular NG0203 is the only expected error for plain TypeScript construction.
      if (error?.code !== -203) throw error;
    }
    if (!destroyRef) {
      ownedInjector = Injector.create({ providers: [] });
      injector = ownedInjector;
    }

    let ready = false;
    const registerWatcher = (store: object) =>
      (this.watcher = watchState(
        store as any,
        () => {
          this.stateVersion.update((version) => version + 1);
          // Ignore setup notifications. New Akita subscriptions already read the current state.
          if (!ready) return;
          this.pendingChange = true;
          if (this.batchDepth === 0) {
            // Not inside an Akita operation: a direct write on `signalStore` (patchState, NgRx updaters...).
            this._onDirectWrite();
          } else {
            this._onAkitaWrite();
          }
        },
        { injector }
      ));
    this.createSignalStores(initialState, registerWatcher);
    ready = true;
    const stop = () => {
      this.stopWatching = undefined;
      this.watcher?.destroy();
      this.watcher = undefined;
      this.changes$.complete();
    };
    const unregister = destroyRef?.onDestroy(stop);
    this.stopWatching = () => {
      unregister?.();
      stop();
      // This injector is owned by the bridge, never the caller's injector.
      (ownedInjector as { destroy?: () => void })?.destroy?.();
    };
  }

  /**
   * A write that does not come from an Akita operation. Subclasses can add Akita side effects.
   * @internal
   */
  protected _onDirectWrite() {
    this.flushChange();
  }

  /**
   * A write made by an Akita operation (inside `_batch`).
   * @internal
   */
  protected _onAkitaWrite() {}

  /** @internal */
  protected flushChange() {
    if (isTransactionInProcess()) {
      this.handleTransaction();
      return;
    }
    this.emitChange();
  }

  private emitChange() {
    this.pendingChange = false;
    let action: StoreSnapshotAction | undefined = undefined;
    if (this.withAction) {
      action = currentAction;
      resetCustomAction();
    }
    this.withAction = true;
    if (isDev() && action) {
      dispatchUpdate(this.storeName, action);
    }
    this.changes$.next(action);
  }

  /**
   * Hook for subclasses (e.g. EntityStore) to strip keys from initialState
   * that are managed by withEntities() instead of withState().
   * For class instances, wraps in { __classInstance__ } to preserve prototype.
   */
  protected _filterInitialStateForSignalStore(initialState: S): any {
    if (isPlainObject(initialState)) {
      return initialState;
    }
    // Class instance: wrap so withState doesn't spread and lose the prototype
    return { __classInstance__: initialState };
  }

  private watchTransaction() {
    commit().subscribe(() => {
      this.inTransaction = false;
      this.emitChange();
    });
  }

  private isResettable() {
    if (this.resettable === false) {
      return false;
    }
    return this.resettable || getAkitaConfig().resettable;
  }

  private handleTransaction() {
    if (!this.inTransaction) {
      this.watchTransaction();
      this.inTransaction = true;
    }
  }

  private getCacheTTL() {
    return (this.cacheConfig && this.cacheConfig.ttl) || getAkitaConfig().ttl;
  }

  protected withAdditionalSignalStoreConfig(): any[] {
    return [];
  }
}
