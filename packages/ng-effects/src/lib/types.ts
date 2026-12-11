import { Subject } from 'rxjs';

export interface EffectOptions {
  /** Set `true` if the effect dispatches an action. Defaults to `false`. */
  dispatch?: boolean;
}

export interface Effect extends Subject<Action> {
  isEffect: boolean;
  name: string | null;
  dispatchAction: boolean;
}

export interface Action {
  type: string;
  [key: string]: any;
}
