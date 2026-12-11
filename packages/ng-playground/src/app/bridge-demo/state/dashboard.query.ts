import { Injectable } from '@angular/core';
import { Query } from '@akita-to-ngrx-signals/core';
import { DashboardState, DashboardStore } from './dashboard.store';

@Injectable({ providedIn: 'root' })
export class DashboardQuery extends Query<DashboardState> {
  title$ = this.select('title');
  filterStatus$ = this.select('filterStatus');
  lastUpdatedBy$ = this.select('lastUpdatedBy');
  loading$ = this.selectLoading();

  constructor(protected store: DashboardStore) {
    super(store);
  }
}
