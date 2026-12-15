import { sharedSingleton } from './globalState';
import { isBrowser } from './root';

type DevListener = (dev: boolean) => void;
type ListenerRef = { deref(): DevListener | undefined };
type EnvState = { dev: boolean; listeners: ListenerRef[] };

// Shared by every copy of the package (see globalState.ts): prod mode enabled by one copy applies to all
const env: EnvState = sharedSingleton('env', () => ({ dev: true, listeners: [] }));

export let __DEV__ = env.dev;

// Keeps this copy's live `__DEV__` binding in sync when any copy enables prod mode. The shared list only
// holds weak references: a copy that is unloaded (HMR, jest.isolateModules) can be garbage collected.
const syncDev: DevListener = (dev) => {
  __DEV__ = dev;
};
const WeakRefCtor = (globalThis as any).WeakRef;

function liveListeners(): DevListener[] {
  const live: DevListener[] = [];
  env.listeners = env.listeners.filter((ref) => {
    const listener = ref.deref();
    if (listener) live.push(listener);
    return !!listener;
  });
  return live;
}

if (env.dev) {
  liveListeners();
  env.listeners.push(WeakRefCtor ? new WeakRefCtor(syncDev) : { deref: () => syncDev });
}

export function enableAkitaProdMode() {
  env.dev = false;
  __DEV__ = false;
  liveListeners().forEach((listener) => listener(false));
  // prod mode cannot be turned off: no listener is needed anymore
  env.listeners = [];
  if (isBrowser) {
    delete (window as any).$$stores;
    delete (window as any).$$queries;
  }
}

// @internal
export function isDev() {
  return env.dev;
}
