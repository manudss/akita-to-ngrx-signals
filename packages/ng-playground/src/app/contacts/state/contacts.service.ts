import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Contact } from './contact.model';
import { PaginationResponse } from 'akita-to-ngrx-signals';
import { getContacts } from '../contacts.data';

@Injectable({ providedIn: 'root' })
export class ContactsService {
  getPage(params): Observable<PaginationResponse<Contact>> {
    return getContacts(params);
  }
}
