// Plain ESM, as a published third-party package would ship it. It only knows the original Akita name.
import { isDev, Query, Store } from '@datorama/akita';

export const LEGACY_STORE_NAME = 'legacy-third-party';

export function createLegacyStore() {
  const store = new Store({ count: 0 }, { name: LEGACY_STORE_NAME });
  return { store, query: new Query(store) };
}

export const LegacyStore = Store;
export const legacyIsDev = isDev;
