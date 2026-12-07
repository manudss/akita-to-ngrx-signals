# AGENTS.md

## Project Overview

This is a **migration workspace** from Akita (legacy RxJS state management) to **@ngrx/signals** (Angular Signals-based state management). It's an Nx monorepo containing both the original Akita library and a local re-implementation/test-bed of the ngrx-signals API.

## Architecture

- **`packages/akita/`** — Original Akita state management library (`@datorama/akita`). Store/Query pattern with RxJS. Legacy, unmaintained.
- **`packages/ngrx-signals/`** — Local implementation of `@ngrx/signals` API for testing migration patterns. Built with esbuild, outputs CJS.
  - `src/` — Core: `signalStore`, `signalState`, `withState`, `withComputed`, `withMethods`, `withProps`, `withHooks`, `patchState`, `signalStoreFeature`
  - `entities/` — Entity management sub-package (`withEntities`, entity updaters)
  - `rxjs-interop/` — RxJS bridging utilities
  - `schematics/` — `ng-add` schematic
  - `migrations/` — Automatic code migrations (18.x → 19.x breaking changes)
  - `spec/` — Unit tests (Jest)
- **`packages/ng-entity-service/`** — Angular HTTP entity service plugin for Akita
- **`packages/ng-router-store/`** — Angular router state sync for Akita
- **`packages/ng-playground/`** — Angular app for manual testing

## Key Patterns

### ngrx-signals Store Composition
Stores are composed via feature functions passed as arguments to `signalStore()`:
```typescript
const MyStore = signalStore(
  withState({ items: [] }),
  withComputed(({ items }) => ({ count: computed(() => items().length) })),
  withMethods((store) => ({ load: () => patchState(store, { items: [...] }) })),
  withHooks({ onInit: (store) => store.load() })
);
```
The `signal-store.ts` file uses **extensive TypeScript overloads** (up to 15 features) for type inference — do not simplify these.

### Path Aliases (tsconfig.base.json)
- `@datorama/akita` → `packages/akita/src/index.ts`
- `@datorama/akita-ng-entity-service` → `packages/ng-entity-service/src/index.ts`
- `@datorama/akita-ng-router-store` → `packages/ng-router-store/src/index.ts`
- `@local-tests/ngrx-signals` → `packages/ngrx-signals/src/index.ts`

## Development Commands

| Task | Command |
|------|---------|
| Install dependencies | `yarn install` (Yarn 1.22.x, Node >= 20.16) |
| Build ngrx-signals | `nx build ngrx-signals` |
| Build all libs | `nx run-many --target=build --all --exclude=ng-playground` |
| Test ngrx-signals | `nx test ngrx-signals` |
| Test akita | `nx test akita` |
| Serve playground | `nx serve ng-playground` |
| Commit (conventional) | `yarn c` (uses git-cz) |

## Testing

- **Framework:** Jest 29 with `ts-jest` / `jest-preset-angular`
- **Test location:** `packages/ngrx-signals/spec/*.spec.ts` and `packages/akita/src/lib/__tests__/`
- Tests use `TestBed` from `@angular/core/testing` and a `createLocalService` helper from `spec/helpers.ts`
- State is verified by calling signal getters directly: `expect(store.foo()).toBe('bar')`

## Conventions

- **Commits:** Conventional Commits enforced via commitlint (`@commitlint/config-conventional`)
- **Formatting:** Prettier 2.6
- **TypeScript:** Strict mode is OFF (`strict: false`, `noImplicitAny: false`, `strictNullChecks: false`)
- **Default branch:** `master`
- **Package manager:** Yarn 1 (classic), `yarn.lock` is the only lockfile (no package-lock.json). Do not use npm or Yarn Berry
- **Volta** pins Node 20.16.0 and Yarn 1.22.x


## Package names

npm scope `@akita-to-ngrx-signals`. Import from these names, never from `akita-to-ngrx-signals` or `@datorama/*`:

| Akita package | npm package here | Folder |
| --- | --- | --- |
| `@datorama/akita` | `@akita-to-ngrx-signals/core` | `packages/akita` |
| `@datorama/akita-ng-entity-service` | `@akita-to-ngrx-signals/ng-entity-service` | `packages/ng-entity-service` |
| `@datorama/akita-ng-router-store` | `@akita-to-ngrx-signals/ng-router-store` | `packages/ng-router-store` |
| `@datorama/akita-ng-effects` | `@akita-to-ngrx-signals/ng-effects` | `packages/ng-effects` |
