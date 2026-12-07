import { guid, ID } from 'akita-to-ngrx-signals';

export type Todo = {
  id: ID;
  title: string;
  completed: boolean;
};

export function createTodo(title: Todo['title']) {
  return {
    id: guid(),
    title,
    completed: false
  } as Todo;
}
