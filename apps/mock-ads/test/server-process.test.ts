import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const serverEntry = path.join(appDir, 'dist', 'server.js');

function runServer(env: Record<string, string>) {
  return spawnSync(process.execPath, [serverEntry], {
    cwd: appDir,
    env: { PATH: process.env.PATH ?? '', ...env },
    encoding: 'utf8',
    timeout: 20_000,
  });
}

describe('server entry point (subprocess)', () => {
  beforeAll(() => {
    // Build the production entry so the test runs the same file as `npm start`.
    const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
    const build = spawnSync(process.execPath, [tsc, '-p', 'tsconfig.build.json'], {
      cwd: appDir,
      encoding: 'utf8',
    });
    expect(build.status, build.stdout + build.stderr).toBe(0);
  }, 120_000);

  it('exits non-zero naming PORT when PORT=abc', () => {
    const r = runServer({ PORT: 'abc' });
    expect(r.status).not.toBe(0);
    expect(r.status).not.toBeNull();
    expect(r.stderr).toMatch(/PORT/);
  });

  it('exits non-zero naming MOCK_ADS_ANCHOR_DATE when it is invalid', () => {
    const r = runServer({ PORT: '0', MOCK_ADS_ANCHOR_DATE: '2026-02-30' });
    expect(r.status).not.toBe(0);
    expect(r.status).not.toBeNull();
    expect(r.stderr).toMatch(/MOCK_ADS_ANCHOR_DATE/);
  });
});
