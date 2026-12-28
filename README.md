# Ledgerwatch

## Toolchain

- Node 24 (see `.nvmrc`) and the npm bundled with it. No pnpm, yarn or corepack.
- `npm ci`, then `npm run lint`, `npm run typecheck`, `npm test`.
- `typescript` is pinned to `~6.0` because `typescript-eslint` supports `<6.1`. Upgrade both together.

## Dependency install scripts

`.npmrc` keeps install scripts enabled (needed later for `mongodb-memory-server`).
Any lockfile change that adds or changes a `hasInstallScript: true` entry needs a security review.

## Temporary workarounds (remove once `apps/*` or `packages/*` exist)

- `scripts/typecheck.mjs`: npm fails `--workspaces` with "No workspaces found!" when none exist.
  Then set the root script to `npm run typecheck --workspaces --if-present` (keeping the root `tsc -p .` check).
- The `root` placeholder project in `vitest.config.ts`.
