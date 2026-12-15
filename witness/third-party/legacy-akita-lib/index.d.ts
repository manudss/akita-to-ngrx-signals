import { Query, Store } from '@datorama/akita';

export declare const LEGACY_STORE_NAME = 'legacy-third-party';
export declare function createLegacyStore(): {
  store: Store<{ count: number }>;
  query: Query<{ count: number }>;
};
export declare const LegacyStore: typeof Store;
export declare const legacyIsDev: () => boolean;
