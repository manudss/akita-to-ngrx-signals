import { isSignal, signal, WritableSignal } from '@angular/core';
import { getState, patchState, signalStore, withState } from '@ngrx/signals';

type State = Record<PropertyKey, unknown>;
type SignalDictionary = Record<PropertyKey, WritableSignal<unknown>>;

/**
 * NgRx doesn't export STATE_SOURCE. Discover its identity once from a fresh, empty signal store,
 * not from user-supplied store features or a description stripped in production builds.
 */
const ProbeStore = signalStore({ protectedState: false }, withState({}));
const probeSymbols = Object.getOwnPropertySymbols(new ProbeStore());
const stateSourceKey = probeSymbols.length === 1 ? probeSymbols[0] : undefined;
// Keep the signal referenced by a public slice getter if that key is later restored.
const removedSlices = new WeakMap<object, Map<PropertyKey, WritableSignal<unknown>>>();
const hasOwn = (obj: object, key: PropertyKey) => Object.prototype.hasOwnProperty.call(obj, key);

function isWritableSignal(value: unknown): value is WritableSignal<unknown> {
  return isSignal(value) && typeof (value as WritableSignal<unknown>).set === 'function';
}

function findStateSource(store: object): WritableSignal<State> | SignalDictionary {
  const source = stateSourceKey && (store as Record<symbol, unknown>)[stateSourceKey];
  if (isWritableSignal(source)) return source as WritableSignal<State>;
  if (source && typeof source === 'object' && Reflect.ownKeys(source).every((key) => isWritableSignal(source[key]))) {
    return source as SignalDictionary;
  }
  throw new Error('Akita: unable to replace state because the NgRx signal store has no supported writable state source. Check the installed @ngrx/signals version.');
}

/** Keep key order for JSON.stringify-based comparators without interpreting prototype keys. */
function keepKeyOrder(current: State, next: State): State {
  const existing = Reflect.ownKeys(current).filter((key) => hasOwn(next, key));
  const added = Reflect.ownKeys(next).filter((key) => !hasOwn(current, key));
  return Object.fromEntries([...existing, ...added].map((key) => [key, next[key]]));
}

/**
 * Replace the whole state (patchState only merges), then wake synchronous NgRx watchers once.
 * NgRx >=19.1 stores one signal per key, so this is not a single signal write. Keep surrounding
 * writes inside Store._batch when a larger Akita operation also needs a single notification.
 */
export function replaceState(store: object, nextState: object): void {
  const source = findStateSource(store);
  const current = getState(store as any) as State;
  const next = hasOwn(nextState, '__classInstance__') ? (nextState as State) : keepKeyOrder(current, nextState as State);

  if (isWritableSignal(source)) {
    source.set(next);
  } else {
    let removed = removedSlices.get(store);
    for (const key of Reflect.ownKeys(source)) {
      if (!hasOwn(next, key)) {
        // Existing NgRx slice accessors can still hold this signal after the key is removed.
        if (hasOwn(store, key) && isSignal(store[key])) {
          if (!removed) removedSlices.set(store, (removed = new Map()));
          removed.set(key, source[key]);
        }
        source[key].set(undefined);
        delete source[key];
      }
    }
    for (const key of Reflect.ownKeys(next)) {
      if (hasOwn(source, key)) {
        source[key].set(next[key]);
      } else {
        const accessor = removed?.get(key);
        accessor?.set(next[key]);
        removed?.delete(key);
        Object.defineProperty(source, key, { value: accessor ?? signal(next[key]), writable: true, enumerable: true, configurable: true });
      }
    }
  }
  // Direct signal writes bypass NgRx's watcher notification. No updater: NgRx 19.0 would otherwise
  // deep-freeze (and copy) the whole state, Akita decides itself what is frozen.
  patchState(store as any);
}
