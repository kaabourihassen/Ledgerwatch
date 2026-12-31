import express, { type Express } from 'express';

// No dependencies yet; the parameter keeps the buildApp(deps) shape required by ADR-002.
export type AppDeps = Record<string, never>;

export function buildApp(_deps: AppDeps = {}): Express {
  void _deps;
  const app = express();
  app.disable('x-powered-by');
  app.get('/healthz', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });
  return app;
}
