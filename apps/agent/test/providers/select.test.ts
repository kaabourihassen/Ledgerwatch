import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../../src/config.js';
import { ConfigError } from '../../src/providers/errors.js';
import { RecordedProvider } from '../../src/providers/recorded.js';
import { selectProvider } from '../../src/providers/select.js';

const fixtureDir = resolve(import.meta.dirname, '../../fixtures');
const realEnv = process.env;
const setEnv = (value: NodeJS.ProcessEnv) =>
  Object.defineProperty(process, 'env', { value, configurable: true, writable: true });

afterEach(() => {
  setEnv(realEnv);
  vi.unstubAllEnvs();
});

describe('selectProvider', () => {
  it('returns a RecordedProvider factory without reading API key env vars', () => {
    const read: string[] = [];
    setEnv(
      new Proxy(realEnv, {
        get(t, p, r) {
          read.push(String(p));
          return Reflect.get(t, p, r) as unknown;
        },
      }),
    );
    const factory = selectProvider({ MODEL_PROVIDER: 'recorded', RECORDED_FIXTURE_DIR: fixtureDir });
    const provider = factory('sample-tool-call');
    expect(provider).toBeInstanceOf(RecordedProvider);
    expect(read).not.toContain('ANTHROPIC_API_KEY');
    expect(read).not.toContain('OPENAI_API_KEY');
  });

  it.each(['claude', 'openai'] as const)('throws ConfigError for %s', (name) => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'sk-secret-value');
    const cfg = loadConfig({ MODEL_PROVIDER: name });
    try {
      selectProvider(cfg);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ConfigError);
      expect((e as Error).message).toContain(name);
      expect((e as Error).message).toContain('not yet available');
      expect((e as Error).message).not.toContain('sk-secret-value');
    }
  });
});
