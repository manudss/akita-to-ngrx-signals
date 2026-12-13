import { Injectable } from '@angular/core';
import { Store, StoreConfig } from '@akita-to-ngrx-signals/core';
import { ProjectStatus } from './project.model';

export interface DashboardState {
  title: string;
  filterStatus: 'all' | ProjectStatus;
  loading: boolean;
  lastUpdatedBy: 'akita' | 'signals' | null;
}

export function createInitialDashboardState(): DashboardState {
  return {
    title: 'Bridge Demo Dashboard',
    filterStatus: 'all',
    loading: false,
    lastUpdatedBy: null,
  };
}

@Injectable({ providedIn: 'root' })
@StoreConfig({ name: 'bridge-dashboard' })
export class DashboardStore extends Store<DashboardState> {
  constructor() {
    super(createInitialDashboardState());
  }
}
