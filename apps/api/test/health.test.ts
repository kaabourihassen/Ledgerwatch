import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { defineRoute, getRouteTable } from '../src/http/routeTable.js';
import { healthHandler } from '../src/routes/health.js';

describe('GET /healthz', () => {
  it('returns 200 when mongo answers, without a session', async () => {
    const res = await request(buildApp({ pingMongo: async () => {} })).get('/healthz');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', deps: { mongo: 'ok' } });
  });

  it('returns 503 when the ping fails and leaks nothing', async () => {
    const secret = 'mongodb://user:pw@host/db';
    const res = await request(
      buildApp({
        pingMongo: async () => {
          throw new Error(secret);
        },
      }),
    ).get('/healthz');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'degraded', deps: { mongo: 'down' } });
    expect(res.text).not.toContain('pw');
  });

  it('returns 503 when the ping never resolves', async () => {
    const app = express();
    defineRoute(app, {
      method: 'get',
      path: '/healthz',
      handlers: [healthHandler(() => new Promise<void>(() => {}), 50)],
    });
    const res = await request(app).get('/healthz');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'degraded', deps: { mongo: 'down' } });
  });

  it('is in the route table', () => {
    const app = buildApp({ pingMongo: async () => {} });
    expect(getRouteTable(app)).toContainEqual({ method: 'GET', path: '/healthz' });
  });
});
