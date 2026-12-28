# Ledgerwatch

## Toolchain

- Node 24 (see `.nvmrc`) and the npm bundled with it. No pnpm, yarn or corepack.
- `npm ci`, then `npm run lint`, `npm run typecheck`, `npm test`.
- `typescript` is pinned to `~6.0` because `typescript-eslint` supports `<6.1`. Upgrade both together.
- Node apps must set `"types": ["node"]` in their own tsconfig: TypeScript 6 defaults `types` to empty, so extending only `tsconfig.base.json` does not load `@types/node`.

## Dependency install scripts

`.npmrc` keeps install scripts enabled (needed later for `mongodb-memory-server`).
Any lockfile change that adds or changes a `hasInstallScript: true` entry needs a security review.
`node scripts/check-install-scripts.mjs <base-package-lock.json>` lists such entries and exits 1 if there are any; CI should run it against the base branch lockfile (and run installs without secrets in the environment).

Install-script packages currently in the lockfile (pending Security Reviewer sign-off): `fsevents` (optional, darwin only). Other transitive packages pending review: `lightningcss` (MPL-2.0) and `napi-windows-process-start-time` (win32 native, 0.x).

## Temporary workarounds (remove once `apps/*` or `packages/*` exist)

- `scripts/typecheck.mjs`: npm fails `--workspaces` with "No workspaces found!" when none exist.
  Then set the root script to `npm run typecheck --workspaces --if-present` (keeping the root `tsc -p .` check).
- The `root` placeholder project in `vitest.config.ts`.
- `passWithNoTests` in `vitest.config.ts`: remove once T2/T3 add tests; left in place it can hide a broken `include` glob.

Follow-up (required in T2, T3 and T6): remove all three workarounds, and in T6 run the workspace delegation path of `scripts/typecheck.mjs` once, because it has not been exercised yet.
