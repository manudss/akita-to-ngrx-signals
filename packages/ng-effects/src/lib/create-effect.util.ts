import { Observable } from 'rxjs';
import { setMetadata } from './effect.utils';
import { EffectOptions } from './types';

export function createEffect<T>(actions$: () => Observable<T>, options?: EffectOptions): Observable<T> {
  const effect = actions$();
  setMetadata(effect, null, { dispatch: false, ...options });
  return effect;
}
