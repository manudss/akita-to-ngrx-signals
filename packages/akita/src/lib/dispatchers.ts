import { ReplaySubject, Subject } from 'rxjs';
import { StoreSnapshotAction } from './actions';
import { sharedSingleton } from './globalState';

// Shared by every copy of the package (see globalState.ts)
const dispatchers = sharedSingleton('dispatchers', () => ({
  deleteStore: new Subject<string>(),
  addStore: new ReplaySubject<string>(50, 5000),
  updateStore: new Subject<{ storeName: string; action: StoreSnapshotAction }>(),
}));

// @internal
export const $$deleteStore: Subject<string> = dispatchers.deleteStore;
// @internal
export const $$addStore: ReplaySubject<string> = dispatchers.addStore;
// @internal
export const $$updateStore: Subject<{ storeName: string; action: StoreSnapshotAction }> = dispatchers.updateStore;

// @internal
export function dispatchDeleted(storeName: string) {
  $$deleteStore.next(storeName);
}

// @internal
export function dispatchAdded(storeName: string) {
  $$addStore.next(storeName);
}

// @internal
export function dispatchUpdate(storeName: string, action: StoreSnapshotAction) {
  $$updateStore.next({ storeName, action });
}
