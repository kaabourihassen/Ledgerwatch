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

`.npmrc` keeps install scripts enabled (needed later for `mongodb-memory-server`).
Any lockfile change that adds or changes a `hasInstallScript: true` entry needs a security review.
`node scripts/check-install-scripts.mjs <base-package-lock.json>` lists such entries and exits 1 if there are any; CI should run it against the base branch lockfile (and run installs without secrets in the environment).

Install-script packages currently in the lockfile (pending Security Reviewer sign-off): `fsevents` (optional, darwin only). Other transitive packages pending review: `lightningcss` (MPL-2.0) and `napi-windows-process-start-time` (win32 native, 0.x).

## Temporary workarounds

- `scripts/typecheck.mjs`: a wrapper kept from before workspaces existed (npm fails `--workspaces` with "No workspaces found!" when none exist).
  Follow-up (Product Owner to confirm a task): set the root script to `npm run typecheck --workspaces --if-present` (keeping the root `tsc -p .` check) and delete the wrapper.
