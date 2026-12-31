import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MISSING_BINARY_MESSAGE, startMongo } from '../../../test/setup/mongo.js';

describe('harness: binary is never downloaded at test time', () => {
  const saved = process.env.MONGOMS_DOWNLOAD_DIR;
  let dir: string | undefined;

  afterEach(() => {
    if (saved === undefined) delete process.env.MONGOMS_DOWNLOAD_DIR;
    else process.env.MONGOMS_DOWNLOAD_DIR = saved;
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it('rejects quickly with the "run npm ci" message when the binary is missing', async () => {
    dir = mkdtempSync(join(tmpdir(), 'mms-empty-'));
    process.env.MONGOMS_DOWNLOAD_DIR = dir;
    const started = Date.now();
    // MongoDB resolves any cached binary first (download dir, ~/.cache, node_modules/.cache),
    // so a version that was never installed stands in for "binary missing".
    await expect(startMongo('7.0.99')).rejects.toThrow(MISSING_BINARY_MESSAGE);
    expect(MISSING_BINARY_MESSAGE).toMatch(/npm ci/);
    expect(process.env.MONGOMS_RUNTIME_DOWNLOAD).toBe('false');
    expect(Date.now() - started).toBeLessThan(10000);
  }, 10000);
});
