import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import { generateSeed } from '../src/seed/seed.js';

const ANCHOR = '2026-01-31';
const campaignId = generateSeed({ anchorDate: ANCHOR }).accounts[0]!.campaigns[0]!.id;
const range = encodeURIComponent(JSON.stringify({ since: '2026-01-29', until: '2026-01-30' }));

const PATHS = [
  '/healthz',
  '/v19.0/act_demo/campaigns',
  '/v19.0/act_demo/campaigns?fields=id,name,insights',
  '/v19.0/act_nope/campaigns',
  `/v19.0/${campaignId}/insights?time_increment=1`,
  `/v19.0/${campaignId}/insights?time_range=${range}`,
  '/v19.0/unknown/insights',
];

async function snapshot(at: string) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(at));
  try {
    const app = buildApp({ anchorDate: ANCHOR });
    const out: { path: string; status: number; headers: Record<string, unknown>; text: string }[] =
      [];
    for (const path of PATHS) {
      const res = await request(app).get(path);
      const headers = { ...res.headers };
      delete headers.date; // the standard Date header is the only permitted time-dependent header
      out.push({ path, status: res.status, headers, text: res.text });
    }
    return out;
  } finally {
    vi.useRealTimers();
  }
}

describe('time independence', () => {
  afterEach(() => vi.useRealTimers());

  it('responses do not depend on the current time and expose no X-Powered-By', async () => {
    const a = await snapshot('2031-03-04T05:06:07.000Z');
    const b = await snapshot('2044-11-22T23:59:58.000Z');
    expect(b).toEqual(a);
    for (const r of a) {
      expect(r.headers['x-powered-by']).toBeUndefined();
      expect(r.headers['last-modified']).toBeUndefined();
      expect(r.headers['expires']).toBeUndefined();
      expect(r.text).not.toMatch(/2031|2044/);
    }
  });
});
