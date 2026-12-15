import { Component, OnInit } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { DashboardQuery } from '../state/dashboard.query';
import { ProjectsQuery } from '../state/projects.query';
import { ProjectsStore } from '../state/projects.store';
import { DashboardStore } from '../state/dashboard.store';
import { Project } from '../state/project.model';

@Component({
  selector: 'app-state-viewer',
  templateUrl: './state-viewer.component.html',
  standalone: false,
})
export class StateViewerComponent implements OnInit {
  // --- Akita reads (Observable) ---
  akitaTitle$: Observable<string>;
  akitaFilter$: Observable<string>;
  akitaLastUpdatedBy$: Observable<string>;
  akitaProjects$: Observable<Project[]>;
  akitaCount$: Observable<number>;

  // Direct signal store access (same source of truth)
  projectsSigStore: any;
  dashboardSigStore: any;

  constructor(
    private dashboardQuery: DashboardQuery,
    private projectsQuery: ProjectsQuery,
    private projectsStore: ProjectsStore,
    private dashboardStore: DashboardStore,
  ) {}

  ngOnInit() {
    this.projectsSigStore = this.projectsStore.signalStore;
    this.dashboardSigStore = this.dashboardStore.signalStore;

    this.akitaTitle$ = this.dashboardQuery.title$;
    this.akitaFilter$ = this.dashboardQuery.filterStatus$;
    this.akitaLastUpdatedBy$ = this.dashboardQuery.lastUpdatedBy$.pipe(
      map((v) => v || '—')
    );
    this.akitaProjects$ = this.projectsQuery.selectAll();
    this.akitaCount$ = this.projectsQuery.selectCount();
  }
}
