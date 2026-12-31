import express, { type Express } from 'express';
import { defineRoute } from './http/routeTable.js';
import { healthHandler, type MongoPing } from './routes/health.js';

export interface AppDeps {
  /** Resolves when Mongo answers a ping, rejects otherwise. */
  pingMongo: MongoPing;
}

// /healthz is registered before any session, rate-limit or request-logging middleware,
// so none of them apply to it.
export function buildApp(deps: AppDeps): Express {
  const app = express();
  app.disable('x-powered-by');
  defineRoute(app, { method: 'get', path: '/healthz', handlers: [healthHandler(deps.pingMongo)] });
  return app;
}
