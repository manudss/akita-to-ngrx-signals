import { Component } from '@angular/core';
import { Observable } from 'rxjs';
import { Router } from '@angular/router';
import { AuthService } from '../auth/state/auth.service';
import { AuthQuery } from '../auth/state/auth.query';
import { CartQuery } from '../cart/state/cart.query';

@Component({
    selector: 'app-nav',
    template: `
    <nav>
      <div class="nav-wrapper cyan lighten-2">
        <a class="brand-logo" routerLink="/">
          <img src="/assets/akita.svg" class="logo" />
        </a>
        <ul id="nav-mobile" class="right hide-on-med-and-down">
          <li *ngIf="isLoggedIn$ | async"><a (click)="logout()">Logout</a></li>
          <li *ngFor="let item of navItems">
            <a routerLinkActive="blue-text text-lighten-2" [routerLink]="item.route">{{ item.label }}</a>
          </li>
          <li>
            <a routerLinkActive="blue-text text-lighten-2" routerLink="cart" [state]="{ hello: 'world' }"
              >Cart <span class="new badge">{{ count$ | async }}</span></a
            >
          </li>
        </ul>
      </div>
    </nav>
  `,
    standalone: false
})
export class NavComponent {
  navItems = [
    { label: 'Todos', route: 'todos' },
    { label: 'Contacts', route: 'contacts' },
    { label: 'Stories', route: 'stories' },
    { label: 'Movies', route: 'movies' },
    { label: 'Widgets', route: 'widgets' },
    { label: 'Posts', route: 'posts' },
    { label: 'Bridge Demo', route: 'bridge-demo' },
  ];
  count$: Observable<number>;
  isLoggedIn$: Observable<boolean>;

  constructor(private cartQuery: CartQuery, private authService: AuthService, private authQuery: AuthQuery, private router: Router) {
    this.count$ = this.cartQuery.selectCount();
    this.isLoggedIn$ = this.authQuery.isLoggedIn$;
  }

  logout() {
    this.authService.logout();
    this.router.navigateByUrl('login');
  }

  resetStores() {
    this.router.navigateByUrl('login');
  }
}
