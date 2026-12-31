import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { generateSeed } from '../src/seed/seed.js';

const ANCHOR = '2026-01-31';
const app = buildApp({ anchorDate: ANCHOR });
const OAUTH = { type: 'OAuthException', code: 100 };

describe('GET /v19.0/act_demo/campaigns', () => {
  it('returns 12 items with exact fields and string types', async () => {
    const res = await request(app).get('/v19.0/act_demo/campaigns');
    const seed = generateSeed({ anchorDate: ANCHOR }).accounts[0]!.campaigns;
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(12);
    const ids = res.body.data.map((c: { id: string }) => c.id);
    expect(ids).toEqual([...ids].sort());
    res.body.data.forEach((c: Record<string, unknown>, i: number) => {
      expect(Object.keys(c).sort()).toEqual(
        ['daily_budget', 'effective_status', 'id', 'name', 'status'],
      );
      for (const v of Object.values(c)) expect(typeof v).toBe('string');
      expect(c.daily_budget).toBe(String(seed[i]!.dailyBudgetMinor));
    });
    expect(res.body.paging.cursors).toEqual({
      before: Buffer.from(ids[0]).toString('base64url'),
      after: Buffer.from(ids[11]).toString('base64url'),
    });
  });

  it('limits fields, always keeping id, ignoring unknown', async () => {
    const res = await request(app).get('/v19.0/act_demo/campaigns?fields=name,bogus');
    expect(Object.keys(res.body.data[0]).sort()).toEqual(['id', 'name']);
    const res2 = await request(app).get('/v19.0/act_demo/campaigns?fields=id,name');
    expect(Object.keys(res2.body.data[0]).sort()).toEqual(['id', 'name']);
  });

  it('nests 28 insights rows with fields=id,insights', async () => {
    const res = await request(app).get('/v19.0/act_demo/campaigns?fields=id,insights');
    for (const c of res.body.data) {
      expect(Object.keys(c).sort()).toEqual(['id', 'insights']);
      expect(c.insights.data).toHaveLength(28);
    }
  });

  it('404s for an unknown account', async () => {
    const res = await request(app).get('/v19.0/act_nope/campaigns');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject(OAUTH);
    expect(typeof res.body.error.message).toBe('string');
  });
});

describe('GET /v19.0/:campaignId/insights', () => {
  const id = generateSeed({ anchorDate: ANCHOR }).accounts[0]!.campaigns[0]!.id;
  const metrics = generateSeed({ anchorDate: ANCHOR }).accounts[0]!.campaigns[0]!.metrics;

  it('returns the 28 daily rows by default', async () => {
    const res = await request(app).get(`/v19.0/${id}/insights?time_increment=1`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(28);
    expect(res.body.data[27].date_start).toBe(ANCHOR);
    const row = res.body.data[0];
    expect(Object.keys(row).sort()).toEqual(
      ['action_values', 'actions', 'campaign_id', 'clicks', 'date_start', 'date_stop', 'spend'],
    );
    expect(row.campaign_id).toBe(id);
    expect(row.date_stop).toBe(row.date_start);
    expect(row.clicks).toBe(String(metrics[0]!.clicks));
    expect(row.actions).toEqual([
      { action_type: 'offsite_conversion.fb_pixel_purchase', value: String(metrics[0]!.conversions) },
    ]);
    expect(row.spend).toMatch(/^\d+\.\d{2}$/);
    expect(row.action_values[0].value).toMatch(/^\d+\.\d{2}$/);
  });

  it('returns a subset for an explicit time_range', async () => {
    const tr = encodeURIComponent(JSON.stringify({ since: '2026-01-29', until: '2026-01-30' }));
    const res = await request(app).get(`/v19.0/${id}/insights?time_range=${tr}`);
    expect(res.status).toBe(200);
    expect(res.body.data.map((r: { date_start: string }) => r.date_start)).toEqual([
      '2026-01-29',
      '2026-01-30',
    ]);
  });

  it('returns empty data for a range outside the window', async () => {
    const tr = encodeURIComponent(JSON.stringify({ since: '2020-01-01', until: '2020-01-05' }));
    const res = await request(app).get(`/v19.0/${id}/insights?time_range=${tr}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [] });
  });

  it('clamps a partly overlapping range to the seed window', async () => {
    const tr = encodeURIComponent(JSON.stringify({ since: '2025-12-01', until: '2026-01-05' }));
    const res = await request(app).get(`/v19.0/${id}/insights?time_range=${tr}`);
    expect(res.status).toBe(200);
    expect(res.body.data.map((r: { date_start: string }) => r.date_start)).toEqual([
      '2026-01-04',
      '2026-01-05',
    ]);
  });

  it('ends the window at a non-default MOCK_ADS_ANCHOR_DATE', async () => {
    const custom = buildApp({ anchorDate: '2026-03-15' });
    const cid = generateSeed({ anchorDate: '2026-03-15' }).accounts[0]!.campaigns[0]!.id;
    const res = await request(custom).get(`/v19.0/${cid}/insights?time_increment=1`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(28);
    expect(res.body.data[0].date_start).toBe('2026-02-16');
    expect(res.body.data[27].date_start).toBe('2026-03-15');
  });

  it.each([
    ['bad JSON', '{nope'],
    ['bad date', JSON.stringify({ since: '2026-02-30', until: '2026-03-01' })],
    ['non-date', JSON.stringify({ since: 'x', until: '2026-03-01' })],
    ['since > until', JSON.stringify({ since: '2026-01-30', until: '2026-01-01' })],
  ])('400s on %s', async (_n, value) => {
    const res = await request(app).get(`/v19.0/${id}/insights?time_range=${encodeURIComponent(value)}`);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject(OAUTH);
  });

  it('404s for an unknown campaign', async () => {
    const res = await request(app).get('/v19.0/999/insights');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject(OAUTH);
  });
});

describe('health, headers and determinism', () => {
  it('GET /healthz returns ok', async () => {
    const res = await request(app).get('/healthz');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('disables x-powered-by', async () => {
    const res = await request(app).get('/healthz');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('returns Meta error shape for unknown paths', async () => {
    const res = await request(app).get('/nothing');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject(OAUTH);
  });

  it('two instances return byte-identical bodies', async () => {
    const other = buildApp({ anchorDate: ANCHOR });
    for (const path of ['/v19.0/act_demo/campaigns?fields=id,name,insights', '/healthz']) {
      const a = await request(app).get(path);
      const b = await request(other).get(path);
      expect(b.text).toBe(a.text);
    }
  });
});
