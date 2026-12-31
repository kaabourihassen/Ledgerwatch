# Ledgerwatch

## Prerequisites

- Node 24 with its bundled npm (see `.nvmrc`)
- [uv](https://docs.astral.sh/uv/)
- Python 3.12 (see `services/analytics/.python-version`)

## Verifying the scaffold (S1.1)

Run from a clean checkout; every command must exit 0:

```sh
npm ci
npm run lint
npm run typecheck
npm test
cd services/analytics && uv sync --frozen && uv run pytest
```

`npm test` includes `tooling/repo-hygiene.test.ts`, which checks that `.env` is git-ignored, that `.env.example` holds placeholders only, and that no tracked file matches common secret patterns. On failure it names the file and the pattern, never the value.

## Toolchain

- Node 24 (see `.nvmrc`) and the npm bundled with it.
- `typescript` is pinned to `~6.0` because `typescript-eslint` supports `<6.1`. Upgrade both together.
- Node apps must set `"types": ["node"]` in their own tsconfig: TypeScript 6 defaults `types` to empty, so extending only `tsconfig.base.json` does not load `@types/node`.

## Dependency install scripts

`.npmrc` keeps install scripts enabled (needed by `mongodb-memory-server`); never pass `--ignore-scripts` to `npm ci`.
Any lockfile change that adds or changes a `hasInstallScript: true` entry needs a security review.
`node scripts/check-install-scripts.mjs <base-package-lock.json>` lists such entries and exits 1 if there are any; CI should run it against the base branch lockfile (and run installs without secrets in the environment).

Install-script packages currently in the lockfile (pending Security Reviewer sign-off): `fsevents` (optional, darwin only) and `mongodb-memory-server` (its postinstall downloads the pinned `mongod` from fastdl.mongodb.org; `config.mongodbMemoryServer.md5Check` is an MD5 integrity check against the upstream `.md5` file from the same origin: it catches corruption but gives no authenticity guarantee, and pinned SHA-256 digests are a Security Reviewer decision). Other transitive packages pending review: `lightningcss` (MPL-2.0) and `napi-windows-process-start-time` (win32 native, 0.x).

## Integration tests

- `npm ci` downloads the MongoDB binary (version pinned in `package.json` under `config.mongodbMemoryServer.version`). Tests never download it (`MONGOMS_RUNTIME_DOWNLOAD=false`); a missing binary fails fast with a "run `npm ci`" message.
- Binary location: with no `MONGOMS_DOWNLOAD_DIR`, the postinstall stores it under `node_modules/.cache/mongodb-memory-server`, and `npm ci` deletes `node_modules`, so every clean install downloads it again. To use `~/.cache/mongodb-binaries` (AC-2), export `MONGOMS_DOWNLOAD_DIR=$HOME/.cache/mongodb-binaries` before `npm ci` and the tests; the CI patch does this. The postinstall only warns if the download fails, so `npm ci` can succeed without a binary; the tests then fail fast with the "run `npm ci`" message.
- Run `npm run test:integration` at the root, or `npm run test:integration -w @ledgerwatch/db` for one workspace. Only `*.int.test.ts` files run; `npm test` runs unit tests and does not start MongoDB.
- No Docker or network is needed once `npm ci` has run.
- The `mongod` binary needs system libraries, notably `libcurl.so.4` (for example `apt-get install libcurl4`). Without it the server fails to start.
- The root `package.json` overrides `mongodb-memory-server-core`'s `mongodb` to `~7.10` to avoid the vulnerable nested `mongodb@7.5.0`. Remove the override once an upstream release depends on a patched driver.
- The CI job is in `tooling/ci/LW-63-integration.workflow.patch`. A human must apply it, because the platform cannot push `.github/workflows`. Its install-script check is blocking.

## Temporary workarounds

- `scripts/typecheck.mjs`: a wrapper kept from before workspaces existed (npm fails `--workspaces` with "No workspaces found!" when none exist).
  Follow-up (Product Owner to confirm a task): set the root script to `npm run typecheck --workspaces --if-present` (keeping the root `tsc -p .` check) and delete the wrapper.
