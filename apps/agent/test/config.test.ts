import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';
import { ConfigError } from '../src/providers/errors.js';

describe('loadConfig', () => {
  it('rejects an unknown MODEL_PROVIDER naming variable and value', () => {
    expect(() => loadConfig({ MODEL_PROVIDER: 'bogus' })).toThrow(ConfigError);
    try {
      loadConfig({ MODEL_PROVIDER: 'bogus' });
    } catch (e) {
      expect((e as Error).message).toContain('MODEL_PROVIDER');
      expect((e as Error).message).toContain('bogus');
      expect((e as Error).message).toContain('recorded, claude, openai');
    }
  });

  it('defaults to recorded and the agent fixtures dir', () => {
    const c = loadConfig({});
    expect(c.MODEL_PROVIDER).toBe('recorded');
    expect(c.RECORDED_FIXTURE_DIR).toBe(resolve(import.meta.dirname, '../fixtures'));
  });

  it('treats empty values (as in .env.example) as unset', () => {
    expect(loadConfig({ MODEL_PROVIDER: '', RECORDED_FIXTURE_DIR: '' }).MODEL_PROVIDER).toBe('recorded');
  });
});

describe('worker entry point', () => {
  // Inside the (gitignored) dist dir so node can resolve the zod dependency.
  const distDir = resolve(import.meta.dirname, '../dist');
  mkdirSync(distDir, { recursive: true });
  const out = mkdtempSync(join(distDir, 'test-'));
  afterAll(() => rmSync(out, { recursive: true, force: true }));
  beforeAll(() => {
    const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
    execFileSync(
      process.execPath,
      [tsc, '-p', resolve(import.meta.dirname, '../tsconfig.build.json'), '--outDir', out],
      { stdio: 'pipe' },
    );
  }, 120_000);

  it('exits 1 naming MODEL_PROVIDER and the invalid value', () => {
    const r = spawnSync(process.execPath, [join(out, 'main.js')], {
      env: { PATH: process.env.PATH, MODEL_PROVIDER: 'bogus', SECRET_OTHER: 'do-not-log' },
      encoding: 'utf8',
    });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('MODEL_PROVIDER');
    expect(r.stderr).toContain('bogus');
    expect(r.stderr).not.toContain('do-not-log');
  });

  it('starts cleanly with defaults and stops with exit 0 on SIGTERM', () => {
    // The worker is long-running now (heartbeat), so it is stopped with SIGTERM after a short run.
    const r = spawnSync(process.execPath, [join(out, 'main.js')], {
      env: { PATH: process.env.PATH, AGENT_HEARTBEAT_FILE: join(out, 'hb') },
      encoding: 'utf8',
      timeout: 3000,
      killSignal: 'SIGTERM',
    });
    expect(r.stdout).toContain('started');
    expect(r.stderr).not.toContain('Agent failed to start');
    expect(r.status).toBe(0);
  });
});
