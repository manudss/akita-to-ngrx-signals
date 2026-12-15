import { Component } from '@angular/core';
import { RouterQuery } from '@akita-to-ngrx-signals/ng-router-store';

@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    standalone: false
})
export class AppComponent {
  constructor(r: RouterQuery) {
    // r.select().subscribe(console.log);
  }
}
