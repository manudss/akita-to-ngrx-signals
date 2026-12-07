import { setMetadata } from './effect.utils';
import { EffectOptions } from './types';

export function Effect(options?: EffectOptions) {
  const opts = { dispatch: false, ...options };
  return function (classProto: any, propKey: string): any {
    let returnValue: any;
    Object.defineProperty(classProto, propKey, {
      get() {
        return returnValue;
      },
      set(value: any) {
        setMetadata(value, propKey, opts);
        returnValue = value;
      },
      enumerable: true,
    });
  };
}
