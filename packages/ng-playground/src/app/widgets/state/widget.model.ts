import { ID } from '@akita-to-ngrx-signals/core';

export type Widget = {
  id: ID;
  name: string;
};

let _id = 0;

export function createWidget() {
  return {
    id: ++_id,
    name: `Widget ${_id}`
  } as Widget;
}

export function resetId(count?: number) {
  _id = count || 0;
}
