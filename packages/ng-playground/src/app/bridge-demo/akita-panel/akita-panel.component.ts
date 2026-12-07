import { Component } from '@angular/core';
import { Observable } from 'rxjs';
import { ID } from '@akita-to-ngrx-signals/core';
import { BridgeDemoService } from '../state/bridge-demo.service';
import { ProjectsQuery } from '../state/projects.query';
import { DashboardQuery } from '../state/dashboard.query';
import { Project, ProjectStatus } from '../state/project.model';

@Component({
  selector: 'app-akita-panel',
  templateUrl: './akita-panel.component.html',
  standalone: false,
})
export class AkitaPanelComponent {
  projects$: Observable<Project[]>;
  title$: Observable<string>;
  filterStatus$: Observable<string>;

  filters: Array<{ label: string; value: 'all' | ProjectStatus }> = [
    { label: 'All', value: 'all' },
    { label: 'Active', value: 'active' },
    { label: 'Draft', value: 'draft' },
    { label: 'Archived', value: 'archived' },
  ];

  constructor(
    private service: BridgeDemoService,
    private projectsQuery: ProjectsQuery,
    private dashboardQuery: DashboardQuery
  ) {
    this.projects$ = this.projectsQuery.selectAll();
    this.title$ = this.dashboardQuery.title$;
    this.filterStatus$ = this.dashboardQuery.filterStatus$;
  }

  changeTitle(input: HTMLInputElement) {
    if (input.value.trim()) {
      this.service.changeTitle(input.value.trim());
    }
  }

  changeFilter(filter: 'all' | ProjectStatus) {
    this.service.changeFilter(filter);
  }

  addProject(input: HTMLInputElement) {
    if (input.value.trim()) {
      this.service.addProject(input.value.trim());
      input.value = '';
    }
  }

  deleteProject(id: ID) {
    this.service.deleteProject(id);
  }

  toggleStatus(id: ID, currentStatus: ProjectStatus) {
    const next: ProjectStatus = currentStatus === 'active' ? 'archived' : 'active';
    this.service.updateProjectStatus(id, next);
  }

  archiveAll() {
    this.service.archiveAll();
  }
}
