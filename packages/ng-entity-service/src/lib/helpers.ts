import { isNumber, isString } from '@akita-signals/core';

export function isID(idOrConfig: any) {
  return isNumber(idOrConfig) || isString(idOrConfig);
}
