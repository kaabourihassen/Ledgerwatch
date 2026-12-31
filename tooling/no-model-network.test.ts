import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

describe('tests run without model keys or model network access', () => {
  it('has no model API keys in the environment', () => {
    expect(process.env.ANTHROPIC_API_KEY).toBeUndefined();
    expect(process.env.OPENAI_API_KEY).toBeUndefined();
  });

  it('blocks fetch to model provider hosts', async () => {
    await expect(fetch('https://api.anthropic.com/v1/messages')).rejects.toThrow(/not allowed in tests/);
    await expect(fetch('https://api.openai.com/v1/chat/completions')).rejects.toThrow(/not allowed in tests/);
  });

  it('does not block other hosts', async () => {
    // Port 1 on localhost refuses the connection: the error must not be the model-network block.
    const err = await fetch('http://127.0.0.1:1/').then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(String(err)).not.toMatch(/not allowed in tests/);
  });

  it('keeps CI workflows free of secrets.* and model key variables', () => {
    const dir = join(root, '.github', 'workflows');
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir).filter((f) => /\.ya?ml$/.test(f))) {
      const text = readFileSync(join(dir, name), 'utf8');
      expect(text, `${name} must not reference secrets`).not.toMatch(/secrets\./);
      expect(text, `${name} must not set model keys`).not.toMatch(/(ANTHROPIC|OPENAI)_API_KEY/);
    }
  });
});
