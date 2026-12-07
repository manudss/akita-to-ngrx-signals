import { Injectable } from '@angular/core';
import { ActorsStore, ActorsState } from './actors.store';
import { QueryEntity } from 'akita-to-ngrx-signals';

@Injectable({ providedIn: 'root' })
export class ActorsQuery extends QueryEntity<ActorsState> {
  constructor(protected store: ActorsStore) {
    super(store);
  }
}
