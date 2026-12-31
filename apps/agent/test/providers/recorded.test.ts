import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RecordedProvider } from '../../src/providers/recorded.js';
import { RecordedProviderExhausted } from '../../src/providers/errors.js';
import type { CompletionRequest } from '../../src/providers/types.js';

const fixtureDir = resolve(import.meta.dirname, '../../fixtures');
const make = () => new RecordedProvider({ fixtureDir, conversationId: 'sample-tool-call' });
const req = (): CompletionRequest => ({
  system: 's',
  messages: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }],
  tools: [],
  maxTokens: 100,
});

afterEach(() => vi.unstubAllGlobals());

describe('RecordedProvider', () => {
  it('replays the sample fixture in order without network or API keys', async () => {
    const fetchStub = vi.fn(() => {
      throw new Error('network used');
    });
    vi.stubGlobal('fetch', fetchStub);
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    vi.stubEnv('OPENAI_API_KEY', '');
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.OPENAI_API_KEY;

    const p = make();
    expect(p.name).toBe('recorded');
    const r = req();
    const stops: string[] = [];
    for (let i = 0; i < 10; i++) {
      const res = await p.complete(structuredClone(r));
      stops.push(res.stopReason);
      expect(res.model).toBe('recorded-sample-1');
      if (res.stopReason === 'end_turn') break;
      r.messages.push({ role: 'assistant', content: res.content });
      const tu = res.content.find((b) => b.type === 'tool_use');
      r.messages.push({
        role: 'user',
        content: [{ type: 'tool_result', toolUseId: tu && tu.type === 'tool_use' ? tu.id : '', content: '{}', isError: false }],
      });
    }
    expect(stops).toEqual(['tool_use', 'end_turn']);
    expect(p.captured.length).toBe(2);
    expect(p.captured[1]!.messages.length).toBe(3);
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('rejects one call too many with RecordedProviderExhausted', async () => {
    const p = make();
    await p.complete(req());
    await p.complete(req());
    const err = await p.complete(req()).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(RecordedProviderExhausted);
    expect(err).toMatchObject({ conversationId: 'sample-tool-call', callIndex: 2, stepCount: 2 });
  });

  it('names the path and conversationId for missing and invalid fixtures', () => {
    expect(() => new RecordedProvider({ fixtureDir, conversationId: 'nope' })).toThrow(
      /nope\.json.*nope/,
    );
    const dir = mkdtempSync(join(tmpdir(), 'rec-'));
    writeFileSync(join(dir, 'bad.json'), JSON.stringify({ conversationId: 'bad', model: 'm', steps: [] }));
    expect(() => new RecordedProvider({ fixtureDir: dir, conversationId: 'bad' })).toThrow(
      /bad\.json.*bad/,
    );
  });

  it('rejects path-like conversation ids', () => {
    expect(() => new RecordedProvider({ fixtureDir, conversationId: '../x' })).toThrow(/Invalid/);
  });

  it('isolates replays from mutation of responses and captured requests', async () => {
    const p = make();
    const a = await p.complete(req());
    a.content.length = 0;
    (a.usage as { tokensIn: number }).tokensIn = 999;
    const input = req();
    await p.complete(input);
    input.messages.length = 0;
    expect(p.captured[1]!.messages.length).toBe(1);

    const q = make();
    const b = await q.complete(req());
    expect(b.content.length).toBe(2);
    expect(b.usage.tokensIn).toBe(120);
  });
});
