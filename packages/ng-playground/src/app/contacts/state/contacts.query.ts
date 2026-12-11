import { Injectable } from '@angular/core';
import { ContactsStore, ContactState } from './contacts.store';
import { QueryEntity } from '@akita-to-ngrx-signals/core';

@Injectable({ providedIn: 'root' })
export class ContactsQuery extends QueryEntity<ContactState> {
  constructor(protected store: ContactsStore) {
    super(store);
  }
}
