import { Injectable } from '@angular/core';
import { StoriesStore, StoriesState } from './stories.store';
import { QueryEntity } from '@akita-to-ngrx-signals/core';

@Injectable({
  providedIn: 'root'
})
export class StoriesQuery extends QueryEntity<StoriesState> {
  constructor(protected store: StoriesStore) {
    super(store);
  }
}
