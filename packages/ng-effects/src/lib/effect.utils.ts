import { EffectOptions } from './types';

export function setMetadata(effect: any, propertyName: string | null, effectOptions: EffectOptions) {
  Object.defineProperty(effect, 'isEffect', { enumerable: true, configurable: false, writable: false, value: true });
  Object.defineProperty(effect, 'name', { enumerable: true, configurable: false, writable: false, value: propertyName });
  Object.defineProperty(effect, 'dispatchAction', { enumerable: true, configurable: false, writable: false, value: effectOptions.dispatch });
}
