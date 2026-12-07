import { Injectable } from '@angular/core';
import { Actor } from './actor.model';
import { EntityState, EntityStore, StoreConfig } from '@akita-to-ngrx-signals/core';

export interface ActorsState extends EntityState<Actor> {}

@Injectable({ providedIn: 'root' })
@StoreConfig({ name: 'actors' })
export class ActorsStore extends EntityStore<ActorsState> {
  constructor() {
    super();
  }
}
