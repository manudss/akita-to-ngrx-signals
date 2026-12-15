# Akita on NgRx SignalStore

This fork keeps the Akita Store and Query APIs for Angular apps, with `@ngrx/signals` as the source of truth. The upstream [Datorama Akita](https://github.com/datorama/akita) project is no longer maintained. This fork is a separate project under the `@akita-to-ngrx-signals` scope.

The bridge supports Angular and NgRx majors 19–22. The CI matrix checks compatibility against each supported NgRx major, and a separate Angular 22 app checks the packed libraries in a production browser build.

## Try it now

Install `@akita-to-ngrx-signals/core@9.0.0` from npm after the stable version is published. To try the published preview, use `@akita-to-ngrx-signals/core@beta`. In both cases, install the NgRx Signals major that matches your Angular major. For a local build, use Node 22 and Yarn 1:

```sh
git clone --branch beta https://github.com/manudss/akita-to-ngrx-signals.git
cd akita-to-ngrx-signals
yarn install --frozen-lockfile
yarn build:all
bash witness/scripts/pack.sh
```

Copy `witness/tarballs/` to `vendor/akita/` in your app. In an Angular 22 app, for example, run `yarn add '@ngrx/signals@^22' 'file:./vendor/akita/akita.tgz'`. For Angular 19, 20 or 21, use the corresponding NgRx Signals major. See [installation](docs/docs/installation.mdx) for plugin tarballs, decorators and npm setup.

## Packages

| Package | Folder |
| --- | --- |
| `@akita-to-ngrx-signals/core` | `packages/akita` |
| `@akita-to-ngrx-signals/ng-entity-service` | `packages/ng-entity-service` |
| `@akita-to-ngrx-signals/ng-router-store` | `packages/ng-router-store` |
| `@akita-to-ngrx-signals/ng-effects` | `packages/ng-effects` |

See [how the SignalStore bridge works](docs/docs/signal-store.mdx) for examples of Store, Query, Signals and custom NgRx features. See [MIGRATION.md](MIGRATION.md) to move an existing Akita app, including alias mode, which keeps `@datorama/akita` imports working for third-party packages. See [CONTRIBUTING.md](CONTRIBUTING.md) for local build, testing and release instructions. The [Akita guides](docs/docs) describe the Store and Query APIs.

## Credits

This fork is maintained by [manudss](https://github.com/manudss).

Based on Akita by Netanel Basal and upstream contributors. See [LICENSE](LICENSE).
