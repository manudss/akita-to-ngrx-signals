# Migrating from Akita

Akita's public API is kept. The state now lives in an `@ngrx/signals` store, so your stores, queries and services keep working.

## Migrate now, with built tarballs

1. Build the `beta` tarballs and add them to your app as described in [installation](docs/docs/installation.mdx). Keep the resulting `file:` entries and the matching Angular/NgRx majors.
2. Update the source imports using the table below. You can preview the import rewrite with `yarn exec akita-to-ngrx-signals-migrate src -- --dry-run`; remove `-- --dry-run` to apply it under `src` only. For source in another directory, give its path instead.
3. Remove any legacy dependencies still listed in your app's `package.json`, including the retired DevTools module and its setup. Reinstall with Yarn, build, and run your app's tests. If you use `@StoreConfig`, enable `experimentalDecorators` in `tsconfig.json`.

For the new Signal APIs and the way they share state with Akita queries, see [how the bridge works](docs/docs/signal-store.mdx).

## Use the Angular schematic to rewrite imports

```sh
ng add @akita-to-ngrx-signals/core       # once stable is published
ng add @akita-to-ngrx-signals/core@beta  # published preview
```

The schematic rewrites supported imports and dependency names, configures `experimentalDecorators` and removes common legacy DevTools setup. It selects NgRx 19–22 to match the Angular major, keeps an existing NgRx dependency and warns if the Angular version cannot be inferred. When run from a beta of core, migrated companion packages use the beta tag. Options: `--skip-install`, `--skip-migration`, `--path`, `--alias`, `--package-manager`. To run the import rewrite alone, use `ng generate @akita-to-ngrx-signals/core:migrate-imports`.

## Keep `@datorama/akita` imports (alias mode)

If a third-party package (or code you cannot edit) imports `@datorama/akita`, keep the old imports. Prefer the standalone CLI for an alias-only install, so you avoid adding a second `core` dependency under its new name. Once `9.0.0` is published, run from your Angular app's root:

```sh
npm exec --package=@akita-to-ngrx-signals/core@9.0.0 -- akita-to-ngrx-signals-migrate . --alias --dry-run
npm exec --package=@akita-to-ngrx-signals/core@9.0.0 -- akita-to-ngrx-signals-migrate . --alias
```

The CLI changes manifests, not source files or the lockfile. Install `@ngrx/signals` with the same major as Angular and keep Angular packages such as `@angular/core` and `@angular/common` on the same version. Keep the generated npm `overrides`, Yarn `resolutions` or pnpm config, then install with your project's package manager and commit the updated lockfile. Check decorators and remove old DevTools setup if needed. In the external Yarn Classic test with `akita-filters-plugin@7.0.2`, the standalone CLI plus NgRx 22.0.1 gave the app and plugin one copy of core. `ng add --alias` installed both names in that test. The beta also passed a strict npm install in a minimal project with the generated override, without `--force` or `--legacy-peer-deps`. Run your own build and tests; the whole external app was tested with Yarn, not npm.

The two installed copies share the store registry, the config, transactions, the current action and the prod mode. Keep the same version range for both names. Classes are not shared across copies (`instanceof`), and packages that use Akita internals are not covered. Plugin packages are aliased with the release tag (`latest` or `beta`), because their versions differ from the core version. Your lockfile pins them. The sharing applies to every copy on the page, so independently built apps (micro-frontends) share one registry. Set `globalThis.__AKITA_TO_NGRX_SIGNALS_ISOLATE__ = true` before loading them to keep them apart. In Jest, `jest.resetModules()` no longer resets the registry, config or prod mode. See [alias mode in the installation guide](docs/docs/installation.mdx#keep-datoramaakita-imports-alias-mode) for the generated fields, local tarballs and the limits.

## Check third-party plugins and the test runner

- The schematic only rewrites the packages listed below. Inspect third-party plugins that import Akita at runtime (for example, `akita-filters-plugin@7.0.2`). Use the alias path above to keep a compatible plugin, or upgrade or replace it before removing `@datorama/akita`. Do not pass a forked query to a plugin built for the old package, or leave the old package installed just to satisfy its peer requirement. Unused packages such as `@datorama/akita-ng-forms-manager` and `akita-schematics` can be removed once you verify there are no source or tooling references.
- If Vitest reports an unresolved extensionless import from `@akita-to-ngrx-signals/core/src/`, let Vite process the package instead of delegating it to Node. For example, if your Vitest setup uses `test.server.deps.inline`, replace the old Akita entry with `/@akita-to-ngrx-signals\/core/`.
- Compare the same tests before and after. Exercise custom `@StoreConfig({ idKey: ... })` fields with repeated `upsertMany()` calls, and verify active selections, logout/reset and reactive filters. For these cases, use a preview that includes the custom-ID and active-state corrections; `9.0.0-beta.1` can lose an existing entity when `upsertMany()` receives it again under a custom ID.

## Packages

| Akita | This library |
| --- | --- |
| `@datorama/akita` | `@akita-to-ngrx-signals/core` |
| `@datorama/akita-ng-entity-service` | `@akita-to-ngrx-signals/ng-entity-service` |
| `@datorama/akita-ng-router-store` | `@akita-to-ngrx-signals/ng-router-store` |
| `@datorama/akita-ng-effects` | `@akita-to-ngrx-signals/ng-effects` (same public API: `AkitaNgEffectsModule`, `Actions`, `@Effect`, `createEffect`, `ofType`, `createAction`) |
| `@datorama/akita-ngdevtools` | retired; remove the legacy module and its setup |
| `@datorama/akita-cli` | not covered |

## Known differences

- `EntityStore.update(state)` (the non-entity form) deep-freezes the new state in dev mode. Akita did not freeze the objects you pass there; `Store.update()` of a plain store does not freeze them either.
- `upsertMany()` stores an id given twice for a new entity once. Akita added it twice to `ids` (the NgRx entity state cannot hold duplicate ids).
- Writes made directly on `store.signalStore` with NgRx updaters do not run the Akita hooks (`akitaPreAddEntity`, `akitaPreUpdateEntity`) or change `hasCache`. See [the SignalStore bridge](docs/docs/signal-store.mdx).
