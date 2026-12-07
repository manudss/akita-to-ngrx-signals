import { isNumber, isString } from '@akita-to-ngrx-signals/core';

export function isID(idOrConfig: any) {
  return isNumber(idOrConfig) || isString(idOrConfig);
}
