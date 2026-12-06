import { getState, patchState } from '@ngrx/signals';

type AnyStore = Record<symbol, any>;

/**
 * @ngrx/signals does not export its STATE_SOURCE symbol, but every store carries it as an own
 * symbol property. This is the only place that relies on it: it gives a full state REPLACE
 * (patchState only merges), which Akita's `set`/`reset`/history restore semantics need.
 */
function findStateSource(store: AnyStore): { set(v: unknown): void } | undefined {
  const sym = Object.getOwnPropertySymbols(store).find((s) => s.description === 'STATE_SOURCE');
  return sym ? store[sym] : undefined;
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
  // Fallback with the public API: merge, and clear keys that disappeared.
  const cleared: Record<string, unknown> = {};
  for (const k of Object.keys(current)) {
    if (!(k in next)) cleared[k] = undefined;
  }
  patchState(store as any, { ...cleared, ...next } as any);
}
