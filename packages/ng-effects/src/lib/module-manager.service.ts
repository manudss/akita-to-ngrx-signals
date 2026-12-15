import { Injectable, OnDestroy, Type } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { Actions } from './actions';

@Injectable({ providedIn: 'root' })
export class ModuleManager implements OnDestroy {
  effectInstanceSources = new WeakSet<object>();
  destroyEffects$ = new Subject<void>();

  constructor(private actions$: Actions) {}

  subscribeToEffects(effectInstance: any) {
    for (const key in effectInstance) {
      const property = effectInstance[key];
      if (property && property.isEffect === true) {
        property.pipe(takeUntil(this.destroyEffects$)).subscribe((actionOrSkip: any) => {
          this.dispatchAction(property, actionOrSkip);
        });
      }
    }
  }

  has(effect: Type<any>) {
    return this.effectInstanceSources.has(effect);
  }

  add(effect: Type<any>) {
    this.effectInstanceSources.add(effect);
  }

  private dispatchAction(property: any, actionOrSkip: any) {
    if (property.dispatchAction && this.checkAction(actionOrSkip)) {
      this.actions$.dispatch(actionOrSkip);
    }
  }

  private checkAction(action: any) {
    if (action.type) {
      return true;
    }
    throw new TypeError('Make sure to provide a valid action type or set the option {dispatch: false}');
  }

  ngOnDestroy() {
    this.destroyEffects$.next();
    this.effectInstanceSources = new WeakSet();
  }
}
