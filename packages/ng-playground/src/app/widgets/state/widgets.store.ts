import { Injectable } from '@angular/core';
import { Widget } from './widget.model';
import { EntityState, EntityStore, StoreConfig, MultiActiveState } from '@akita-to-ngrx-signals/core';

export type WidgetsState = EntityState<Widget> & MultiActiveState & {
  name: string;
};

const initState = {
  name: 'Akita widgets',
  active: []
};

@Injectable({ providedIn: 'root' })
@StoreConfig({ name: 'widgets' })
export class WidgetsStore extends EntityStore<WidgetsState> {
  constructor() {
    super(initState);
  }
}
