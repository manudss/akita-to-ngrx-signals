import { Injectable } from '@angular/core';
import { logAction } from '@akita-to-ngrx-signals/core';
import { Subject } from 'rxjs';
import { Action } from './types';

@Injectable({ providedIn: 'root' })
export class Actions extends Subject<Action> {
  dispatch(value: Action) {
    this.logAction(value);
    this.next(value);
  }

  logAction(value: Action) {
    const { type, ...props } = value;
    const hasPayload = Object.getOwnPropertyNames(props).length > 0;
    logAction(type, null, hasPayload ? props : null);
  }
}
