import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MISSING_BINARY_MESSAGE, startMongo } from '../../../test/setup/mongo.js';

describe('harness: binary is never downloaded at test time', () => {
  const names = ['MONGOMS_DOWNLOAD_DIR', 'MONGOMS_RUNTIME_DOWNLOAD', 'MONGOMS_PREFER_GLOBAL_PATH'];
  const saved = Object.fromEntries(names.map((n) => [n, process.env[n]]));
  let dir: string | undefined;

  afterEach(() => {
    for (const n of names) {
      if (saved[n] === undefined) delete process.env[n];
      else process.env[n] = saved[n];
    }
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it('rejects quickly with the "run npm ci" message when the binary is missing', async () => {
    dir = mkdtempSync(join(tmpdir(), 'mms-empty-'));
    process.env.MONGOMS_DOWNLOAD_DIR = dir;
    const started = Date.now();
    // MongoDB resolves any cached binary first (download dir, ~/.cache, node_modules/.cache),
    // so a version that was never installed stands in for "binary missing".
    await expect(startMongo('7.0.99')).rejects.toThrow(MISSING_BINARY_MESSAGE);
    expect(Date.now() - started).toBeLessThan(3000);
  }, 10000);
});
