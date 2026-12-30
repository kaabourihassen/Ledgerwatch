import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { RecordedFixture } from '../../src/providers/fixture.js';
import { ConfigError, ProviderHttpError, RecordedProviderExhausted } from '../../src/providers/errors.js';

const step = {
  response: {
    content: [{ type: 'text', text: 'hi' }],
    stopReason: 'end_turn',
    usage: { tokensIn: 1, tokensOut: 2 },
  },
};
const valid = { conversationId: 'c1', model: 'm', steps: [step] };

describe('RecordedFixture', () => {
  it('parses a valid fixture', () => {
    expect(RecordedFixture.parse(valid)).toEqual(valid);
  });

  it('rejects invalid fixtures with a Zod error', () => {
    const bad = [
      { ...valid, steps: [] },
      {
        ...valid,
        steps: [{ response: { ...step.response, content: [{ type: 'image', text: 'x' }] } }],
      },
      {
        ...valid,
        steps: [{ response: { ...step.response, usage: { tokensIn: -1, tokensOut: 0 } } }],
      },
      { ...valid, extra: true },
    ];
    for (const b of bad) {
      const r = RecordedFixture.safeParse(b);
      expect(r.success).toBe(false);
      expect(r.error).toBeInstanceOf(ZodError);
    }
  });
});

describe('provider errors', () => {
  it('ConfigError message names variable and value', () => {
    const e = new ConfigError('PROVIDER', 'bogus');
    expect(e.message).toContain('PROVIDER');
    expect(e.message).toContain('bogus');
    expect(e.variable).toBe('PROVIDER');
  });

  it('ProviderHttpError exposes status and retriable', () => {
    const e = new ProviderHttpError(429, true);
    expect(e.status).toBe(429);
    expect(e.retriable).toBe(true);
  });

  it('RecordedProviderExhausted carries its context', () => {
    const e = new RecordedProviderExhausted('c1', 3, 2);
    expect([e.conversationId, e.callIndex, e.stepCount]).toEqual(['c1', 3, 2]);
  });
});
