# AGENTS.md

## Project

Angular 19–22 workspace built with Nx. `packages/akita` implements the Akita Store and Query API with official `@ngrx/signals` as the source of truth. The observable API derives from SignalStore. Keep behavior compatible with the original Akita tests.

## Packages and paths

| Package | Source |
| --- | --- |
| `@akita-to-ngrx-signals/core` | `packages/akita/src/index.ts` |
| `@akita-to-ngrx-signals/ng-effects` | `packages/ng-effects/src/index.ts` |
| `@akita-to-ngrx-signals/ng-entity-service` | `packages/ng-entity-service/src/index.ts` |
| `@akita-to-ngrx-signals/ng-router-store` | `packages/ng-router-store/src/index.ts` |

`tsconfig.base.json` maps these names to the workspace source. `packages/ng-playground` tests the workspace aliases. `witness` is an independent Angular app that installs actual tarballs to test the package exports in a production build. Legacy npm names are only for migration inputs and examples in `MIGRATION.md`.

## Checks

- Use Yarn 1 (`yarn.lock`); don't add package-lock.json. CI uses Node 22.
- Install: `yarn install --frozen-lockfile`. Build: `yarn build:all`. Tests: `yarn test:all`.
- Playground: `yarn nx build ng-playground --configuration=development`.
- Witness (after installing at the root): `yarn witness`.
- The matrix checks NgRx 19.0, 19.2, 20, 21 and 22; the separate `latest` lane is informational. The browser witness uses a matching Angular/NgRx 22 pair.
- `packages/akita/src/__tests__/contractAcrossNgrx.spec.ts` covers behavior that depends on NgRx internals.
- Root TypeScript settings are not strict; use Prettier 2.6 for touched code.
- Use conventional commits. Default branch: `master`. The `beta` branch is the dedicated npm beta release branch. Release is manual and defaults to dry run.
