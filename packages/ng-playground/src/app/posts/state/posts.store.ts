import { Injectable } from '@angular/core';
import { EntityState, EntityStore, StoreConfig } from '@akita-to-ngrx-signals/core';
import { Post } from './post.model';

export interface PostsState extends EntityState<Post, number> {}

@Injectable({ providedIn: 'root' })
@StoreConfig({ name: 'posts' })
export class PostsStore extends EntityStore<PostsState> {

  constructor() {
    super();
  }

}

