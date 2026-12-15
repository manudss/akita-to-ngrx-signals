import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { NgModule, provideEnvironmentInitializer } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { BrowserModule } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { HttpMethod, NgEntityServiceGlobalConfig, NG_ENTITY_SERVICE_CONFIG } from '@akita-to-ngrx-signals/ng-entity-service';
import { AkitaNgRouterStoreModule } from '@akita-to-ngrx-signals/ng-router-store';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { AuthGuard } from './auth/auth.guard';
import { AuthModule } from './auth/auth.module';
import { CartModule } from './cart/cart.module';
import { NavComponent } from './nav/nav.component';
import { ProductPageComponent } from './product-page/product-page.component';
import { ProductsModule } from './products/products.module';

import { inject, NgZone } from '@angular/core';
import { akitaDevtools, DevtoolsOptions } from '@akita-to-ngrx-signals/core';

export function provideAkitaDevtools(options: Partial<DevtoolsOptions> = {}) {
  return provideEnvironmentInitializer(() => {
        const initializerFn = (() => {
      return () => {
        akitaDevtools(inject(NgZone), options);
      };
    })();
        return initializerFn();
      });
}

@NgModule({ declarations: [AppComponent, NavComponent, ProductPageComponent],
    bootstrap: [AppComponent], imports: [BrowserModule, ReactiveFormsModule, AppRoutingModule, BrowserAnimationsModule, ProductsModule, CartModule, AuthModule, AkitaNgRouterStoreModule], providers: [
        AuthGuard,
        provideAkitaDevtools(),
        {
            provide: NG_ENTITY_SERVICE_CONFIG,
            useFactory: function () {
                return {
                    baseUrl: 'https://jsonplaceholder.typicode.com',
                    httpMethods: {
                        PUT: HttpMethod.PATCH,
                    },
                } as NgEntityServiceGlobalConfig;
            },
            deps: [],
        },
        provideHttpClient(withInterceptorsFromDi()),
    ] })
export class AppModule {}
