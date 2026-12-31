import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';

afterEach(() => vi.restoreAllMocks());

describe('GET /healthz is open and not rate limited', () => {
  it('returns 200 with no session, cookie or Authorization header', async () => {
    const res = await request(buildApp({ pingMongo: async () => {} }))
      .get('/healthz')
      .unset('Cookie')
      .unset('Authorization');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', deps: { mongo: 'ok' } });
  });

  // The api has no rate limiter yet; a burst well above any plausible per-tenant limit guards the
  // contract that /healthz is never counted by one.
  it.each([
    ['mongo up', async (): Promise<void> => {}, 200],
    [
      'mongo down',
      async (): Promise<void> => {
        throw new Error('down');
      },
      503,
    ],
  ] as const)('answers a burst of 250 requests with only %s status, never 429', async (_name, ping, expected) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const app = buildApp({ pingMongo: ping });
    const statuses: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      const batch = await Promise.all(Array.from({ length: 50 }, () => request(app).get('/healthz')));
      statuses.push(...batch.map((r) => r.status));
    }
    expect(statuses).toHaveLength(250);
    expect(statuses).not.toContain(429);
    expect(statuses.every((s) => s === expected)).toBe(true);
  });
});
