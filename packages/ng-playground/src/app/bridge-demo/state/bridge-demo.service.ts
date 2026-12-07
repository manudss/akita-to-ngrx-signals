import { Injectable } from '@angular/core';
import { ID } from '@akita-to-ngrx-signals/core';
import { DashboardStore } from './dashboard.store';
import { ProjectsStore } from './projects.store';
import { createProject, Project, ProjectStatus } from './project.model';

@Injectable({ providedIn: 'root' })
export class BridgeDemoService {
  constructor(
    private dashboardStore: DashboardStore,
    private projectsStore: ProjectsStore
  ) {}

  changeTitle(title: string) {
    this.dashboardStore.update({ title, lastUpdatedBy: 'akita' });
  }

  changeFilter(filterStatus: 'all' | ProjectStatus) {
    this.dashboardStore.update({ filterStatus, lastUpdatedBy: 'akita' });
  }

  addProject(name: string) {
    const project = createProject(name);
    this.projectsStore.add(project);
    this.dashboardStore.update({ lastUpdatedBy: 'akita' });
  }

  deleteProject(id: ID) {
    this.projectsStore.remove(id);
    this.dashboardStore.update({ lastUpdatedBy: 'akita' });
  }

  updateProjectStatus(id: ID, status: ProjectStatus) {
    this.projectsStore.update(id, { status });
    this.dashboardStore.update({ lastUpdatedBy: 'akita' });
  }

  archiveAll() {
    this.projectsStore.update(null, { status: 'archived' as ProjectStatus });
    this.dashboardStore.update({ lastUpdatedBy: 'akita' });
  }

  seedProjects() {
    const projects: Project[] = [
      createProject('Migration Akita → Signals', 'active'),
      createProject('Documentation API', 'draft'),
      createProject('Tests unitaires', 'active'),
    ];
    this.projectsStore.set(projects);
    this.dashboardStore.update({ lastUpdatedBy: 'akita' });
  }
}
