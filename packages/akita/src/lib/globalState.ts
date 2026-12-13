/**
 * Process-wide state shared by every physical copy of this package.
 *
 * An application can load the library more than once, e.g. when `@datorama/akita` is aliased to
 * `npm:@akita-to-ngrx-signals/core` (third-party packages keep importing `@datorama/akita`) while
 * the companion packages import `@akita-to-ngrx-signals/core`. Each copy then has its own modules,
 * but the store registry, the global config, the transaction state, the current action and the
 * dev/prod mode must stay unique. They live on `globalThis` under a registered symbol, created by
 * the first copy that needs them and reused by the others.
 */

// @internal
export const AKITA_GLOBAL_KEY = Symbol.for('@akita-to-ngrx-signals/core');

// @internal
export function getAkitaGlobalState(): Record<string, any> {
  const root = globalThis as any;
  if (!root[AKITA_GLOBAL_KEY]) {
    Object.defineProperty(root, AKITA_GLOBAL_KEY, { value: {}, configurable: true, enumerable: false, writable: false });
  }
  return root[AKITA_GLOBAL_KEY];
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
