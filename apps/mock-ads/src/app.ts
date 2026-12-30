import express, { type Express } from 'express';
import type { Config } from './config.js';
import { errorHandler, notFoundHandler } from './meta/errors.js';
import { campaignsRouter } from './routes/campaigns.js';
import { healthRouter } from './routes/health.js';
import { insightsRouter } from './routes/insights.js';
import { generateSeed } from './seed/seed.js';

/** Builds the app. Does not listen and does not read process.env. State is per instance. */
export function buildApp(config: Pick<Config, 'anchorDate'>): Express {
  const state = generateSeed({ anchorDate: config.anchorDate });
  const app = express();
  app.disable('x-powered-by');
  app.use(healthRouter());
  app.use(campaignsRouter(state));
  app.use(insightsRouter(state));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
