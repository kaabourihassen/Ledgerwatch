// TEMPORARY wrapper (LW-56): runs `typecheck` in every workspace that defines
// it. Unlike a bare `npm run typecheck --workspaces --if-present`, it exits 0
// when no workspace exists yet (npm fails with "No workspaces found!").
// Remove it, and point the root script at the bare command, once apps/* or
// packages/* exist. It also typechecks the root TypeScript config files.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';

// Use the npm that is running this script (set by `npm run`), not whatever
// `npm` is first on PATH; works on Windows too because node is spawned directly.
const npmCli = process.env.npm_execpath;
if (!npmCli) {
  console.error('typecheck: run this through `npm run typecheck` (npm_execpath is not set).');
  process.exit(1);
}

function run(args, options = {}) {
  const result = spawnSync(process.execPath, args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  });
  if (result.error) {
    console.error(`typecheck: failed to run ${args.join(' ')}: ${result.error.message}`);
    process.exit(1);
  }
  return result;
}

// Root TS files (vitest.config.ts) via the root tsconfig.json.
// --no: never fetch a registry package named `tsc`; only the local TypeScript is used.
const tsc = run([npmCli, 'exec', '--no', '--', 'tsc', '-p', 'tsconfig.json'], {
  stdio: 'inherit',
});
if (tsc.status !== 0) process.exit(tsc.status ?? 1);

const query = run([npmCli, 'query', '.workspace']);
if (query.status !== 0) {
  process.stderr.write(query.stderr ?? '');
  process.exit(query.status ?? 1);
}

let found;
try {
  found = JSON.parse(query.stdout || '[]');
} catch (error) {
  console.error(`typecheck: could not parse \`npm query .workspace\` output: ${error.message}`);
  process.exit(1);
}

if (!Array.isArray(found)) {
  console.error('typecheck: `npm query .workspace` did not return a JSON array.');
  process.exit(1);
}

if (found.length === 0) {
  // Fail closed: npm sees no workspaces, but the filesystem may disagree
  // (e.g. a workspace added without reinstalling).
  let onDisk;
  try {
    onDisk = ['apps', 'packages'].flatMap((dir) =>
      statSync(dir, { throwIfNoEntry: false })?.isDirectory()
        ? readdirSync(dir)
            .filter((d) => existsSync(`${dir}/${d}/package.json`))
            .map((d) => `${dir}/${d}`)
        : [],
    );
  } catch (error) {
    console.error(`typecheck: could not scan apps/ and packages/: ${error.message}`);
    process.exit(1);
  }
  if (onDisk.length > 0) {
    console.error(
      `typecheck: npm reports no workspaces but found ${onDisk.join(', ')}; run \`npm install\`.`,
    );
    process.exit(1);
  }
  console.log('typecheck: no workspaces yet, nothing more to check.');
  process.exit(0);
}

const workspaces = run([npmCli, 'run', 'typecheck', '--workspaces', '--if-present'], {
  stdio: 'inherit',
});
process.exit(workspaces.status ?? 1);
