import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { UntypedFormControl } from '@angular/forms';
import { ID } from '@akita-to-ngrx-signals/core';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { Todo } from '../state/todo.model';

@UntilDestroy()
@Component({
    selector: 'app-todo',
    templateUrl: './todo.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    standalone: false
})
export class TodoComponent implements OnInit, OnDestroy {
  @Input()
  todo: Todo;
  @Output()
  complete = new EventEmitter<Todo>();
  @Output()
  delete = new EventEmitter<ID>();

  control: UntypedFormControl;

  ngOnInit() {
    this.control = new UntypedFormControl(this.todo.completed);

    this.control.valueChanges.pipe(untilDestroyed(this)).subscribe((completed: boolean) => {
      this.complete.emit({ ...this.todo, completed });
    });
  }

  ngOnDestroy(): void {}
}
