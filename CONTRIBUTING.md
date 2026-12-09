# Contributing to Akita

🙏 We would ❤️ for you to contribute to Akita and help make it even better than it is today!

# Getting Started

- This repo uses **yarn 1 (classic)** only. Install [yarn](https://yarnpkg.com/). Do not use `npm install`: there is no package-lock.json, `yarn.lock` is the only lockfile (CI runs `yarn install --frozen-lockfile`).
- Akita is a monorepo built using [Nx workspace](https://nx.dev/).
  - Optionally you can install [@nrwl/cli](https://yarnpkg.com/package/@nrwl/cli) (`yarn global add @nrwl/cli`), otherwise you can just run the NPM scripts provided, see [package.json](package.json).

# Developing

Start by installing all dependencies:

```shell
yarn install
```

Run the tests:

```shell
yarn test:all
```

or for a single `yarn test:lib:[library]`

```shell
yarn test:lib:akita-ng-entity-service
```

Run the playground apps via `yarn serve:app:[app-name]`

```shell
yarn serve:app:angular:akita-store-app
```

**NOTE** you must build the libraries (_once_) before you can `serve` them in an app.

## Building

Build everything (libs & apps)

```shell
yarn build:all
```

Build all apps

```shell
yarn build:apps
```

or build a single app `yarn build:app:angular:[app-name]`

```shell
yarn build:app:angular:akita-store-app
```

Build all libs

```shell
yarn build:libs
```

or build a single library `yarn build:lib:[library]`

```shell
yarn build:lib:akita-ng-entity-service
```

these will create a build in the `dist/` directory.

The playground applications are linked directly to the source files, making it easy to debug the code.

**NOTE** you must build the libs (_once_) before using them in an app or in another library. You must also build them in the their dependency order. However you can build with the `--with-deps` argument, and that should take care of it.

## Coding Rules

To ensure consistency throughout the source code, keep these rules in mind as you are working:

- All features or bug fixes **must be tested** by one or more specs (unit-tests).
- All public API methods **must be documented**.

## Commit Message Guidelines

We have very precise rules over how our git commit messages can be formatted. This leads to **more
readable messages** that are easy to follow when looking through the **project history**. But also,
we use the git commit messages to **generate the Akita changelog**.

### Commit Message Format

Each commit message consists of a **header**, a **body** and a **footer**. The header has a special
format that includes a **type**, a **scope** and a **subject**:

```
<type>(<scope>): <subject>
<BLANK LINE>
<body>
<BLANK LINE>
<footer>
```

The **header** is mandatory and the **scope** of the header is optional.

Any line of the commit message cannot be longer 100 characters! This allows the message to be easier
to read on GitHub as well as in various git tools.

The footer should contain a [closing reference to an issue](https://help.github.com/articles/closing-issues-via-commit-messages/) if any.

Samples: (even more [samples](https://github.com/angular/angular/commits/master))

```
docs(changelog): update changelog to beta.5
```

```
fix(release): need to depend on latest rxjs and zone.js

The version in our package.json gets copied to the one we publish, and users need the latest of these.
```

# Package names

Packages are published under the npm scope `@akita-to-ngrx-signals` (names live in `tools/migration/package-names.json`). The old `akita-to-ngrx-signals` and `akita-to-ngrx-signals-*` names are no longer used.

| Akita package | npm package here | Folder |
| --- | --- | --- |
| `@datorama/akita` | `@akita-to-ngrx-signals/core` | `packages/akita` |
| `@datorama/akita-ng-entity-service` | `@akita-to-ngrx-signals/ng-entity-service` | `packages/ng-entity-service` |
| `@datorama/akita-ng-router-store` | `@akita-to-ngrx-signals/ng-router-store` | `packages/ng-router-store` |
| `@datorama/akita-ng-effects` | `@akita-to-ngrx-signals/ng-effects` | `packages/ng-effects` |

# Publishing to npm (maintainers)

The 4 packages `@akita-to-ngrx-signals/core`, `ng-effects`, `ng-entity-service` and `ng-router-store` are published by the GitHub Actions workflow [`.github/workflows/release.yml`](.github/workflows/release.yml). Nobody publishes from a laptop.

## How it works

| Branch | npm dist-tag | Allowed version |
| --- | --- | --- |
| `master` | `latest` (stable) | `x.y.z` (no prerelease) |
| `beta` | `beta` | `x.y.z-beta.n` |

- **Versioning is manual**: the version is the one written in `packages/*/package.json`. Bump it in the PR you merge (stable: `8.1.0`; beta: `9.0.0-beta.1`, then `9.0.0-beta.2`...).
- On every push to one of those branches the workflow builds, runs `yarn test:all`, then publishes with `npm publish --access public --provenance --tag <latest|beta>`.
- **No double publish**: a version already on npm is skipped. Merging without a version bump publishes nothing. The workflow stops if a stable branch has a prerelease version, or a beta branch a non-beta version, before publishing anything.
- Run `Actions > release (npm) > Run workflow` with "Dry run" checked (default) to see what would be published, without publishing.
- The `beta` branch is a dedicated branch (not a feature branch): create it once from the code to preview (`git push origin <source>:refs/heads/beta`), then merge or push work into it. Beta versions use the `-beta.n` suffix.
- Install a beta: `yarn add @akita-to-ngrx-signals/core@beta`.

## One-time setup

1. On [npmjs.com](https://www.npmjs.com), make sure the organization `akita-to-ngrx-signals` exists and your account has publish rights on it.
2. Account menu > **Access Tokens** > **Generate New Token** > **Classic Token** > type **Automation** (bypasses 2FA, which CI needs). Copy the token, it is shown once.
3. On GitHub: repository **Settings > Secrets and variables > Actions > New repository secret**, name `NPM_TOKEN`, paste the token.
4. Optional but recommended: **Settings > Branches**, protect `master` so that only reviewed PRs reach it.

Never commit the token. The workflow reads it only from `secrets.NPM_TOKEN`.
