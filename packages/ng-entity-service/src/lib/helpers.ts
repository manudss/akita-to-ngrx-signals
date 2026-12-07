import { isNumber, isString } from 'akita-to-ngrx-signals';

export function isID(idOrConfig: any) {
  return isNumber(idOrConfig) || isString(idOrConfig);
}
