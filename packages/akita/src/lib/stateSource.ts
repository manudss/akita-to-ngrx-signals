import { isSignal, signal } from '@angular/core';
import { getState, patchState } from '@ngrx/signals';

type AnyStore = Record<symbol, any>;

/**
 * @ngrx/signals does not export its STATE_SOURCE symbol, but every store carries it as an own
 * symbol property. This is the only place that relies on it: it gives a full state REPLACE
 * (patchState only merges), which Akita's `set`/`reset`/history restore semantics need.
 */
function isSignalDict(v: unknown): v is Record<string | symbol, unknown> {
  if (!v || typeof v !== 'object') return false;
  const keys = Reflect.ownKeys(v as object);
  return keys.length > 0 && keys.every((k) => isSignal((v as any)[k]));
}

/**
 * Finds the state source of a store.
 * - @ngrx/signals 19.0: a writable signal of the whole state (has `set`)
 * - @ngrx/signals 19.1+/20+: a dictionary of one signal per state key (no `set`)
 * The symbol description is only set in dev mode, so fall back to the shape of the value.
 */
function findStateSource(store: AnyStore): any | undefined {
  const symbols = Object.getOwnPropertySymbols(store);
  const named = symbols.find((s) => s.description === 'STATE_SOURCE');
  if (named) return store[named];
  for (const s of symbols) {
    const v = store[s];
    if (typeof v === 'function' && typeof v.set === 'function') return v;
    if (isSignalDict(v)) return v;
  }
  return undefined;
}

/** Keep the key order of the current state (JSON.stringify based comparators depend on it). */
function keepKeyOrder(current: Record<string, unknown>, next: Record<string, unknown>): Record<string, unknown> {
  const ordered: Record<string, unknown> = {};
  for (const k of Object.keys(current)) {
    if (k in next) ordered[k] = next[k];
  }
  for (const k of Object.keys(next)) {
    if (!(k in ordered)) ordered[k] = next[k];
  }
  return ordered;
}

export function replaceState(store: object, nextState: object): void {
  const current = getState(store as any) as Record<string, unknown>;
  const next = current && !('__classInstance__' in nextState) ? keepKeyOrder(current, nextState as Record<string, unknown>) : nextState;
  const source = findStateSource(store as AnyStore);
  if (source && typeof source.set === 'function') {
    source.set(next);
    // `set` bypasses the state watchers: notify them with a no-op patch.
    patchState(store as any, {} as any);
    return;
  }
  // Per-key signals: patchState ignores keys missing from the initial state, so add them first.
  if (source && typeof source === 'object') {
    for (const k of Object.keys(next)) {
      if (!(k in source)) source[k] = signal((next as Record<string, unknown>)[k]);
    }
  }
  // Merge, and clear keys that disappeared.
  const cleared: Record<string, unknown> = {};
  const gone: string[] = [];
  for (const k of Object.keys(current)) {
    if (!(k in next)) {
      cleared[k] = undefined;
      gone.push(k);
    }
  }
  patchState(store as any, { ...cleared, ...next } as any);
  // Replace semantics (as `source.set` in @ngrx/signals 19.0): the keys that disappeared are removed,
  // not left behind as `undefined`.
  if (source && typeof source === 'object' && gone.length) {
    for (const k of gone) delete source[k];
    patchState(store as any, {} as any); // watchers see the state without those keys
  }
}
