import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { attachRouter, defineRoute, getRouteTable } from '../src/http/routeTable.js';
import { healthHandler } from '../src/routes/health.js';

afterEach(() => vi.restoreAllMocks());

describe('GET /healthz', () => {
  it('returns 200 when mongo answers, without a session', async () => {
    const res = await request(buildApp({ pingMongo: async () => {} })).get('/healthz');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', deps: { mongo: 'ok' } });
  });

  it('returns 503 when the ping fails and leaks nothing, not even in the log', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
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
    expect(res.text).not.toContain(secret);
    expect(res.text).not.toContain('mongodb://');
    expect(JSON.stringify(res.headers)).not.toContain('mongodb://');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0])).not.toContain('pw');
    expect(String(warn.mock.calls[0])).not.toContain('mongodb://');
  });

  it('returns 503 and logs a timeout when the ping never resolves', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const app = express();
    defineRoute(app, {
      method: 'get',
      path: '/healthz',
      handlers: [healthHandler(() => new Promise<void>(() => {}), 50)],
    });
    const res = await request(app).get('/healthz');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'degraded', deps: { mongo: 'down' } });
    expect(String(warn.mock.calls[0])).toContain('timeout');
  });

  it('does not report a driver error with a timeout-like message as a timeout', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const res = await request(
      buildApp({
        pingMongo: async () => {
          throw new Error('ping timeout');
        },
      }),
    ).get('/healthz');
    expect(res.status).toBe(503);
    expect(String(warn.mock.calls[0])).not.toContain('timeout');
  });

  it('shares one in-flight ping between concurrent requests', async () => {
    let calls = 0;
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const app = buildApp({
      pingMongo: async () => {
        calls += 1;
        await gate;
      },
    });
    const pending = Promise.all([request(app).get('/healthz'), request(app).get('/healthz')]);
    await new Promise((r) => setTimeout(r, 50));
    release();
    const [a, b] = await pending;
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(calls).toBe(1);
  });

  it('is in the route table', () => {
    const app = buildApp({ pingMongo: async () => {} });
    expect(getRouteTable(app)).toContainEqual({ method: 'GET', path: '/healthz' });
  });
});

describe('routeTable', () => {
  it('registers a router route at its full path and records it in that router table', async () => {
    const app = express();
    const router = express.Router();
    defineRoute(router, { method: 'get', path: '/v1/ping', handlers: [(_req, res) => void res.send('pong')] });
    attachRouter(app, router);
    expect(getRouteTable(router)).toEqual([{ method: 'GET', path: '/v1/ping' }]);
    expect(getRouteTable(app)).toEqual([{ method: 'GET', path: '/v1/ping' }]);
    expect((await request(app).get('/v1/ping')).text).toBe('pong');
  });
});

describe('config', () => {
  it('defaults and parses API_PORT and MONGODB_URI', () => {
    expect(loadConfig({})).toEqual({ API_PORT: 4000, MONGODB_URI: 'mongodb://localhost:27017/ledgerwatch' });
    expect(loadConfig({ API_PORT: '4100', MONGODB_URI: '' }).API_PORT).toBe(4100);
    expect(() => loadConfig({ API_PORT: '1e3' })).toThrow();
  });
});
