import { Injectable } from '@angular/core';
import { QueryEntity } from '@akita-to-ngrx-signals/core';
import { PostsStore, PostsState } from './posts.store';

@Injectable({ providedIn: 'root' })
export class PostsQuery extends QueryEntity<PostsState> {

  constructor(protected store: PostsStore) {
    super(store);
  }

}
