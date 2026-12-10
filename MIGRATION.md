# Migrating from Akita

Akita's public API is kept. The state now lives in an `@ngrx/signals` store, so your stores, queries and services keep working.

## Migrate now, with built tarballs

1. Build the `beta` tarballs and add them to your app as described in [installation](docs/docs/installation.mdx). Keep the resulting `file:` entries and the matching Angular/NgRx majors.
2. Update the source imports using the table below. You can preview the import rewrite with `yarn exec akita-to-ngrx-signals-migrate src -- --dry-run`; remove `-- --dry-run` to apply it under `src` only. For source in another directory, give its path instead.
3. Remove any legacy dependencies still listed in your app's `package.json`, including the retired DevTools module and its setup. Reinstall with Yarn, build, and run your app's tests. If you use `@StoreConfig`, enable `experimentalDecorators` in `tsconfig.json`.

For the new Signal APIs and the way they share state with Akita queries, see [how the bridge works](docs/docs/signal-store.mdx).

## After registry publication: use the schematic

```sh
ng add @akita-to-ngrx-signals/core       # once stable is published
ng add @akita-to-ngrx-signals/core@beta  # once a beta is published
```

The schematic rewrites supported imports and dependency names, configures `experimentalDecorators` and removes common legacy DevTools setup. It selects NgRx 19–22 to match the Angular major, keeps an existing NgRx dependency and warns if the Angular version cannot be inferred. When run from a beta of core, migrated companion packages use the beta tag. Options: `--skip-install`, `--skip-migration`, `--path`. To run the import rewrite alone, use `ng generate @akita-to-ngrx-signals/core:migrate-imports`.

## Packages

| Akita | This library |
| --- | --- |
| `@datorama/akita` | `@akita-to-ngrx-signals/core` |
| `@datorama/akita-ng-entity-service` | `@akita-to-ngrx-signals/ng-entity-service` |
| `@datorama/akita-ng-router-store` | `@akita-to-ngrx-signals/ng-router-store` |
| `@datorama/akita-ng-effects` | `@akita-to-ngrx-signals/ng-effects` (same public API: `AkitaNgEffectsModule`, `Actions`, `@Effect`, `createEffect`, `ofType`, `createAction`) |
| `@datorama/akita-ngdevtools` | retired; remove the legacy module and its setup |
| `@datorama/akita-cli` | not covered |
