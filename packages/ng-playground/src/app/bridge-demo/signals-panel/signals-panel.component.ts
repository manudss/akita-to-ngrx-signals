import { Component, OnInit } from '@angular/core';
import { ID } from '@akita-to-ngrx-signals/core';
import { patchState } from '@ngrx/signals';
import { addEntity, removeEntity, updateEntity, updateAllEntities } from '@ngrx/signals/entities';
import { ProjectsStore } from '../state/projects.store';
import { DashboardStore } from '../state/dashboard.store';
import { ProjectStatus, createProject } from '../state/project.model';

@Component({
  selector: 'app-signals-panel',
  templateUrl: './signals-panel.component.html',
  standalone: false,
})
export class SignalsPanelComponent implements OnInit {
  filters: Array<{ label: string; value: 'all' | ProjectStatus }> = [
    { label: 'All', value: 'all' },
    { label: 'Active', value: 'active' },
    { label: 'Draft', value: 'draft' },
    { label: 'Archived', value: 'archived' },
  ];

  // Direct access to the Akita stores' internal signal stores
  projectsSigStore: any;
  dashboardSigStore: any;

  constructor(
    private projectsStore: ProjectsStore,
    private dashboardStore: DashboardStore,
  ) {}

  ngOnInit() {
    // Access the signal store directly — same object that backs Akita
    this.projectsSigStore = this.projectsStore.signalStore;
    this.dashboardSigStore = this.dashboardStore.signalStore;
  }

  changeTitle(input: HTMLInputElement) {
    if (!input.value.trim()) return;
    // Direct patchState on the signal store — watchState syncs to Akita Observable
    patchState(this.dashboardSigStore, { title: input.value.trim(), lastUpdatedBy: 'signals' });
  }

  changeFilter(filter: 'all' | ProjectStatus) {
    patchState(this.dashboardSigStore, { filterStatus: filter, lastUpdatedBy: 'signals' });
  }

  addProject(input: HTMLInputElement) {
    if (!input.value.trim()) return;
    const project = createProject(input.value.trim());
    // ngrx entity updater on the signal store — watchState syncs to Akita Observable
    patchState(this.projectsSigStore, addEntity(project));
    patchState(this.dashboardSigStore, { lastUpdatedBy: 'signals' });
    input.value = '';
  }

  deleteProject(id: ID) {
    patchState(this.projectsSigStore, removeEntity(id as any));
    patchState(this.dashboardSigStore, { lastUpdatedBy: 'signals' });
  }

  toggleStatus(id: ID, currentStatus: ProjectStatus) {
    const next: ProjectStatus = currentStatus === 'active' ? 'archived' : 'active';
    patchState(this.projectsSigStore, updateEntity({ id: id as any, changes: { status: next } as any }));
    patchState(this.dashboardSigStore, { lastUpdatedBy: 'signals' });
  }

  archiveAll() {
    patchState(this.projectsSigStore, updateAllEntities({ status: 'archived' as const } as any));
    patchState(this.dashboardSigStore, { lastUpdatedBy: 'signals' });
  }
}
