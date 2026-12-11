import { Injectable } from '@angular/core';
import { Genre } from './genre.model';
import { EntityState, EntityStore, StoreConfig } from '@akita-to-ngrx-signals/core';

export interface GenresState extends EntityState<Genre> {}

@Injectable({ providedIn: 'root' })
@StoreConfig({ name: 'genres' })
export class GenresStore extends EntityStore<GenresState> {
  constructor() {
    super();
  }
}
