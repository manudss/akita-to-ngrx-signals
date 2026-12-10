# Akita on NgRx SignalStore

This fork keeps the Akita Store and Query APIs for Angular apps, with `@ngrx/signals` as the source of truth. The upstream [Datorama Akita](https://github.com/datorama/akita) project is no longer maintained. This fork is a separate project under the `@akita-to-ngrx-signals` scope.

The bridge supports Angular and NgRx majors 19–22. The CI matrix checks compatibility against each supported NgRx major, and a separate Angular 22 app checks the packed libraries in a production browser build.

## Packages

| Package | Folder |
| --- | --- |
| `@akita-to-ngrx-signals/core` | `packages/akita` |
| `@akita-to-ngrx-signals/ng-entity-service` | `packages/ng-entity-service` |
| `@akita-to-ngrx-signals/ng-router-store` | `packages/ng-router-store` |
| `@akita-to-ngrx-signals/ng-effects` | `packages/ng-effects` |

See [MIGRATION.md](MIGRATION.md) for the import map, `ng add` and the migration CLI. See [CONTRIBUTING.md](CONTRIBUTING.md) for local build, testing and release instructions. The [Akita guides](docs/docs) describe the Store and Query APIs.

Based on Akita by Netanel Basal and upstream contributors. See [LICENSE](LICENSE).
