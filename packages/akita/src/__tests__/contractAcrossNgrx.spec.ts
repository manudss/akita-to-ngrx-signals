/**
 * Akita contract that must hold for every supported @ngrx/signals version (19.0 to latest).
 * Run on each version by the CI matrix.
 */
import { signalState } from '@ngrx/signals';
import { EntityStore } from '../lib/entityStore';
import { Store } from '../lib/store';
import { StoreConfig } from '../lib/storeConfig';

class Item {
  meta = { tag: 'a' };
  constructor(public id: number) {}
}

@StoreConfig({ name: 'contractPlain' })
class PlainStore extends Store<any> {
  constructor() {
    super({ a: 1, b: 2, nested: { x: 1 } });
  }
}

@StoreConfig({ name: 'contractItems' })
class ItemsStore extends EntityStore<any> {
  constructor() {
    super({ extra: { x: 1 }, toRemove: 'x' });
  }
}

describe('replace semantics: keys that disappear are removed', () => {
  it('Store: _setState with fewer keys removes the others', () => {
    const s = new PlainStore();
    s._setState({ a: 5 } as any);
    expect(Object.keys(s._value())).toEqual(['a']);
    expect('b' in s._value()).toBe(false);
  });

  it('Store: function form too, and keys can come back', () => {
    const s = new PlainStore();
    s._setState(() => ({ a: 5 } as any));
    expect(Object.keys(s._value())).toEqual(['a']);
    s._setState({ a: 6, c: 3 } as any);
    expect(Object.keys(s._value()).sort()).toEqual(['a', 'c']);
  });

  it('EntityStore: a non entity key left out of _setState is removed', () => {
    const s = new ItemsStore();
    s._setState((st: any) => {
      const { toRemove, ...rest } = st;
      return rest;
    });
    expect('toRemove' in s._value()).toBe(false);
    expect('extra' in s._value()).toBe(true);
  });
});

describe('dev mode deep freeze on entity stores', () => {
  it('add() freezes the entity and its nested objects', () => {
    const s = new ItemsStore();
    s.add(new Item(1));
    const e = s._value().entities[1];
    expect(Object.isFrozen(e)).toBe(true);
    expect(Object.isFrozen(e.meta)).toBe(true);
  });

  it('set(), upsert() and update() freeze what they store', () => {
    const s = new ItemsStore();
    s.set([new Item(1)]);
    expect(Object.isFrozen(s._value().entities[1])).toBe(true);
    s.upsert(2, new Item(2));
    expect(Object.isFrozen(s._value().entities[2])).toBe(true);
    s.update(1, { meta: { tag: 'b' } } as any);
    expect(Object.isFrozen(s._value().entities[1].meta)).toBe(true);
  });

  it('update() of a store field freezes the new value', () => {
    const s = new ItemsStore();
    s.update({ extra: { x: 2 } } as any);
    expect(Object.isFrozen((s._value() as any).extra)).toBe(true);
  });
});

class Special {
  n = 1;
}

/** @ngrx/signals 19.0 deep freezes everything itself in dev mode: it cannot be turned off there. */
const ngrxFreezesClassInstances = (() => {
  const probe = signalState({ o: new Special() });
  return Object.isFrozen(probe.o());
})();
const itWhenAkitaDecidesFreeze = ngrxFreezesClassInstances ? it.skip : it;

describe('deepFreezeFn is the only freezing function', () => {
  itWhenAkitaDecidesFreeze('a custom function is used alone (no second default pass)', () => {
    const calls: any[] = [];
    @StoreConfig({ name: 'contractCustom', deepFreezeFn: (o: any) => { calls.push(o); return Object.freeze(o); } })
    class CustomStore extends Store<any> {
      constructor() {
        super({ special: new Special() });
      }
    }
    const s = new CustomStore();
    s._setState((st: any) => ({ ...st, extra: new Special() }));
    expect(calls.length).toBeGreaterThan(0);
    expect(Object.isFrozen((s._value() as any).extra)).toBe(false); // shallow custom fn freezes the top object only
  });

  itWhenAkitaDecidesFreeze('an identity function turns freezing off for class instances', () => {
    @StoreConfig({ name: 'contractOff', deepFreezeFn: (o: any) => o })
    class OffStore extends Store<any> {
      constructor() {
        super({ special: new Special() });
      }
    }
    const s = new OffStore();
    s._setState((st: any) => ({ ...st, extra: new Special() }));
    expect(Object.isFrozen((s._value() as any).extra)).toBe(false);
  });

  itWhenAkitaDecidesFreeze('_setState(object) does not freeze the caller object', () => {
    @StoreConfig({ name: 'contractCaller', deepFreezeFn: (o: any) => o })
    class CallerStore extends Store<any> {
      constructor() {
        super({ a: 1 });
      }
    }
    const s = new CallerStore();
    const mine = new Special();
    s._setState({ a: 2, mine } as any);
    expect(Object.isFrozen(mine)).toBe(false);
  });
});
