import { sharedSingleton } from './globalState';
import { IDS } from './types';

export interface StoreSnapshotAction {
  type: string | null;
  entityIds: IDS[] | null;
  skip: boolean;
  payload: any;
}

// Shared by every copy of the package (see globalState.ts)
const actionState: { currentAction: StoreSnapshotAction; customActionActive: boolean } = sharedSingleton('actions', () => ({
  currentAction: {
    type: null,
    entityIds: null,
    skip: false,
    payload: null,
  },
  customActionActive: false,
}));

// mutated in place, never reassigned
export const currentAction: StoreSnapshotAction = actionState.currentAction;

export function resetCustomAction() {
  actionState.customActionActive = false;
}

// public API for custom actions. Custom action always wins
export function logAction(type: string, entityIds?, payload?: any) {
  setAction(type, entityIds, payload);
  actionState.customActionActive = true;
}

export function setAction(type: string, entityIds?, payload?: any) {
  if (actionState.customActionActive === false) {
    currentAction.type = type;
    currentAction.entityIds = entityIds;
    currentAction.payload = payload;
  }
}

export function setSkipAction(skip = true) {
  currentAction.skip = skip;
}

export function action(action: string, entityIds?) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;
    descriptor.value = function (...args) {
      logAction(action, entityIds);
      return originalMethod.apply(this, args);
    };

    return descriptor;
  };
}
