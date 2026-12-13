import { sharedSingleton } from './globalState';
import { isBrowser } from './root';

type EnvState = { dev: boolean; listeners: Array<(dev: boolean) => void> };

// Shared by every copy of the package (see globalState.ts): prod mode enabled by one copy applies to all
const env: EnvState = sharedSingleton('env', () => ({ dev: true, listeners: [] }));

export let __DEV__ = env.dev;

// keeps this copy's live `__DEV__` binding in sync when any copy enables prod mode
env.listeners.push((dev) => {
  __DEV__ = dev;
});

export function enableAkitaProdMode() {
  env.dev = false;
  env.listeners.forEach((listener) => listener(false));
  if (isBrowser) {
    delete (window as any).$$stores;
    delete (window as any).$$queries;
  }
}

// @internal
export function isDev() {
  return env.dev;
}
