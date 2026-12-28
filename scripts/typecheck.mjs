/* global console, process */
// Runs `typecheck` in every workspace that defines it. Unlike a bare
// `npm run typecheck --workspaces --if-present`, it exits 0 when no workspace
// exists yet (npm fails with "No workspaces found!" in that case).
import { spawnSync } from 'node:child_process';

const npm = 'npm';

const query = spawnSync(npm, ['query', '.workspace'], { encoding: 'utf8' });
if (query.status !== 0) {
  process.stderr.write(query.stderr ?? '');
  process.exit(query.status ?? 1);
}

if (JSON.parse(query.stdout || '[]').length === 0) {
  console.log('typecheck: no workspaces yet, nothing to check.');
  process.exit(0);
}

const run = spawnSync(npm, ['run', 'typecheck', '--workspaces', '--if-present'], {
  stdio: 'inherit',
});
process.exit(run.status ?? 1);
