import { guid, ID } from '@akita-to-ngrx-signals/core';

export type ProjectStatus = 'active' | 'archived' | 'draft';

export interface Project {
  id: ID;
  name: string;
  status: ProjectStatus;
}

export function createProject(name: string, status: ProjectStatus = 'active'): Project {
  return {
    id: guid(),
    name,
    status,
  };
}
