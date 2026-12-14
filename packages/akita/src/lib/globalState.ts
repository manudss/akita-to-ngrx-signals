/**
 * Process-wide state shared by every physical copy of this package.
 *
 * An application can load the library more than once, e.g. when `@datorama/akita` is aliased to
 * `npm:@akita-to-ngrx-signals/core` (third-party packages keep importing `@datorama/akita`) while
 * the companion packages import `@akita-to-ngrx-signals/core`. Each copy then has its own modules,
 * but the store registry, the global config, the transaction state, the current action and the
 * dev/prod mode must stay unique. They live on `globalThis` under a registered symbol, created by
 * the first copy that needs them and reused by the others.
 *
 * The key carries the version of the shared shape: bump it whenever an entry changes in an
 * incompatible way, so that copies with different shapes keep separate states instead of
 * silently reading each other's objects.
 *
 * Opt-out: set `globalThis.__AKITA_TO_NGRX_SIGNALS_ISOLATE__ = true` before the package is loaded
 * (e.g. independently built micro-frontends on one page) and every copy keeps its own state, as
 * Akita did. Alias mode then no longer works: each copy has its own registry.
 */

// @internal
export const AKITA_SHARED_STATE_VERSION = 1;

// @internal
export const AKITA_GLOBAL_KEY = Symbol.for(`@akita-to-ngrx-signals/core/shared-state@${AKITA_SHARED_STATE_VERSION}`);

// @internal
export const AKITA_ISOLATE_FLAG = '__AKITA_TO_NGRX_SIGNALS_ISOLATE__';

// state used by this copy, resolved once: shared, or private when isolated
let resolved: Record<string, any> | undefined;

// @internal
export function getAkitaGlobalState(): Record<string, any> {
  if (resolved) return resolved;
  const root = globalThis as any;
  if (root[AKITA_ISOLATE_FLAG] === true) {
    return (resolved = { version: AKITA_SHARED_STATE_VERSION });
  }
  if (!root[AKITA_GLOBAL_KEY]) {
    Object.defineProperty(root, AKITA_GLOBAL_KEY, { value: { version: AKITA_SHARED_STATE_VERSION }, configurable: true, enumerable: false, writable: false });
  }
  return (resolved = root[AKITA_GLOBAL_KEY]);
}

/**
 * Returns the shared value stored under `key`, creating it with `factory` the first time.
 * Every entry is created lazily, so copies of different versions only share the entries they know.
 */
// @internal
export function sharedSingleton<T>(key: string, factory: () => T): T {
  const state = getAkitaGlobalState();
  if (!Object.prototype.hasOwnProperty.call(state, key)) {
    state[key] = factory();
  }
  return state[key];
}
