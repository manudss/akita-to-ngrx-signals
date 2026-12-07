import { Injectable } from '@angular/core';
import { GenresStore, GenresState } from './genres.store';
import { QueryEntity } from '@akita-to-ngrx-signals/core';

@Injectable({ providedIn: 'root' })
export class GenresQuery extends QueryEntity<GenresState> {
  constructor(protected store: GenresStore) {
    super(store);
  }
}
