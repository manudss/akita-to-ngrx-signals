import { isDev } from './env';
import { sharedSingleton } from './globalState';
import { Query } from './query';
import { isBrowser } from './root';
import { Store } from './store';

// @internal
// Shared by every copy of the package (see globalState.ts)
export const __stores__: { [storeName: string]: Store<any> } = sharedSingleton('stores', () => ({}));

// @internal
export const __queries__: { [storeName: string]: Query<any> } = sharedSingleton('queries', () => ({}));

// a copy loaded after enableAkitaProdMode() (alias mode) must not expose the stores again
if (isBrowser && isDev()) {
  (window as any).$$stores = __stores__;
  (window as any).$$queries = __queries__;
}
