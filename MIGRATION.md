# Migrating from Akita

Akita's public API is kept. The state now lives in an `@ngrx/signals` store, so your stores, queries and services keep working.

## 1. Change the imports

```sh
npx -p @akita-to-ngrx-signals/core akita-to-ngrx-signals-migrate src   # rewrites imports and package.json deps
npx -p @akita-to-ngrx-signals/core akita-to-ngrx-signals-migrate src --dry-run
```

The script rewrites `@datorama/akita`, `@datorama/akita-ng-entity-service`, `@datorama/akita-ng-router-store` and `@datorama/akita-ng-effects` to the `@akita-to-ngrx-signals/*` packages listed in the table below (import, require, dynamic import, subpaths, package.json). The names are defined in one file, `tools/migration/package-names.json`. `akita-ngdevtools` is removed and `-cli` is not migrated; the script warns about them.

Then run your package manager install. `@ngrx/signals` 19 to 22 (matching your Angular major; `ng add` picks it) and `@angular/core` >= 19 are peer dependencies. (This repository itself is yarn only.)

## 2. Use the signal store directly

```ts
const store = new TodosStore();
store.signalStore;                       // the ngrx signal store (source of truth)
patchState(store.signalStore, {...});    // Akita observers are notified

const query = new TodosQuery(store);
query.selectSignal(s => s.filter);       // Signal
query.selectAllSignal();                 // Signal<Entity[]>
query.selectEntitySignal(id);
query.selectCountSignal();
```

## 3. Add signal store features

```ts
@StoreConfig({ name: 'todos', signalFeatures: [withMethods(() => ({ ping: () => 'pong' }))] })
class TodosStore extends EntityStore<TodosState> {}
```

Entity stores use `withEntities` natively.

## Class-based entities

`upsert(..., { baseClass })` keeps entity class instances; see `classBased.spec.ts`.

## ng add

```sh
ng add @akita-to-ngrx-signals/core
```

The schematic selects NgRx 19–22 to match the Angular major. It preserves an existing NgRx dependency, warns when the Angular version cannot be inferred, and stops rather than guessing when the detected major is outside the supported range. When run from a beta of the core package, it selects the beta tag for migrated companion packages.

Installs `@akita-to-ngrx-signals/core` and `@ngrx/signals`, sets `experimentalDecorators` in the root tsconfig, rewrites every Akita import and dependency, and removes `@datorama/akita-ngdevtools` (its import, `AkitaNgDevtools.forRoot()` and `akitaDevtools()`; the ngrx signal store replaces it). Options: `--skip-install`, `--skip-migration`, `--path`. Run the import rewrite alone with `ng generate @akita-to-ngrx-signals/core:migrate-imports`.

## Packages

| Akita | This library |
| --- | --- |
| `@datorama/akita` | `@akita-to-ngrx-signals/core` |
| `@datorama/akita-ng-entity-service` | `@akita-to-ngrx-signals/ng-entity-service` |
| `@datorama/akita-ng-router-store` | `@akita-to-ngrx-signals/ng-router-store` |
| `@datorama/akita-ng-effects` | `@akita-to-ngrx-signals/ng-effects` (same public API: `AkitaNgEffectsModule`, `Actions`, `@Effect`, `createEffect`, `ofType`, `createAction`) |
| `@datorama/akita-ngdevtools` | removed (the ngrx signal store replaces it) |
| `@datorama/akita-cli` | not covered |
