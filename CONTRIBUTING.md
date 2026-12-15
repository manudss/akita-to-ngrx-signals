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

The workflow [`.github/workflows/release.yml`](.github/workflows/release.yml) builds and checks the four scoped packages. It never uploads on push or merge. GitHub requires this workflow filename on the default branch before **Run workflow** is available.

| Branch | npm dist-tag | Allowed version |
| --- | --- | --- |
| `master` | `latest` (stable) | `x.y.z` (no prerelease) |
| `beta` | `beta` | `x.y.z-beta.n` |

## First beta

1. On npmjs.com, sign in to an account that can publish under `@akita-to-ngrx-signals` and enable 2FA. In your account menu, open **Access Tokens > Generate New Token**. In **Packages and scopes**, choose **Read and write (stage only)** and **Only select packages and scopes**; select `@akita-to-ngrx-signals`. Leave **Bypass two-factor authentication** unchecked and **Organizations** on **No access**. Choose a short expiration.
2. Paste it directly into **Settings > Secrets and variables > Actions > New repository secret** in GitHub, as `NPM_TOKEN`. Never paste it into chat or commit it. It is not needed for a dry run.
3. In GitHub **Actions > release (npm) > Run workflow**, choose `beta` and leave **Dry run** checked. Review the CI, versions, peer ranges and `beta` tag. Run again without **Dry run** only when you intend to stage. Staging an unpublished package creates a public `0.0.0-stage` placeholder even though the beta contents are not visible until approved.
4. On npmjs.com, open **Staged Packages** in your account settings and approve `@akita-to-ngrx-signals/core` with 2FA. Check that `core@beta` is available, then approve the three plugins (as a batch if desired). Verify all four resolve with `@beta` before sharing installation commands. There is no atomic multi-package publication. If an upload stops partway, check **Staged Packages** before retrying; a pending version already occupies that version number.

Versions come from `packages/*/package.json`. The beta line starts at `9.0.0-beta.1` for core, entity service and router store, and `2.0.0-beta.1` for effects. Keep the plugins' core peer ranges compatible with the beta core.

## Later releases

After the initial publication, configure [Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) per package, then update the workflow to use OIDC instead of requiring a token before revoking the bootstrap token and removing the secret. The unchanged stable path uses direct publishing; a stage-only token cannot publish stable releases.
