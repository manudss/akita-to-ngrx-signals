import { Injectable, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { currentAction, Store, StoreConfig } from '@akita-to-ngrx-signals/core';
import { map, tap } from 'rxjs/operators';
import { Actions, AkitaNgEffectsModule, createAction, createEffect, Effect, ofType, props } from '..';

const ping = createAction('Ping');
const pong = createAction('Pong', props<{ n: number }>());

@Injectable({ providedIn: 'root' })
@StoreConfig({ name: 'effectsCounter' })
class CounterStore extends Store<{ n: number }> {
  constructor() {
    super({ n: 0 });
  }
}

const seen: string[] = [];

@Injectable({ providedIn: 'root' })
class DemoEffects {
  constructor(private actions$: Actions, private store: CounterStore) {}

  @Effect({ dispatch: true })
  ping$ = this.actions$.pipe(
    ofType(ping),
    map(() => pong({ n: 5 }))
  );

  pong$ = createEffect(() =>
    this.actions$.pipe(
      ofType(pong),
      tap(({ n }) => {
        seen.push('pong' + n);
        this.store.update({ n });
      })
    )
  );
}

@Injectable({ providedIn: 'root' })
class FeatureEffects {
  constructor(private actions$: Actions) {}
  @Effect()
  log$ = this.actions$.pipe(
    ofType(ping),
    tap(() => seen.push('feature'))
  );
}

describe('akita effects on the signal store', () => {
  beforeEach(() => {
    seen.length = 0;
    TestBed.configureTestingModule({ imports: [AkitaNgEffectsModule.forRoot([DemoEffects])] });
  });

  it('runs @Effect and createEffect, re-dispatches when dispatch is true, and writes to the signal-backed store', () => {
    TestBed.inject(Actions).dispatch(ping());
    expect(seen).toEqual(['pong5']);
    expect(TestBed.inject(CounterStore)._value().n).toBe(5);
    expect(TestBed.inject(CounterStore).signalStore).toBeTruthy();
  });

  it('logs dispatched actions through akita', () => {
    TestBed.inject(Actions).dispatch(pong({ n: 1 }));
    expect(currentAction.type).toBeDefined();
  });

  it('does not run an effect class twice', () => {
    TestBed.inject(Actions).dispatch(ping());
    TestBed.inject(Actions).dispatch(ping());
    expect(seen).toEqual(['pong5', 'pong5']);
  });

  it('forFeature registers more effects', () => {
    @NgModule({ imports: [AkitaNgEffectsModule.forFeature([FeatureEffects])] })
    class FeatureModule {}
    TestBed.configureTestingModule({ imports: [FeatureModule] });
    TestBed.inject(Actions).dispatch(ping());
    expect(seen).toContain('feature');
    expect(seen).toContain('pong5');
  });
});
