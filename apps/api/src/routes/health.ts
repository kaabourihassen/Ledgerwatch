import type { RequestHandler } from 'express';

export type MongoPing = () => Promise<void>;

/** Deliberately returns fixed strings only: no env values, URIs or error text. */
export function healthHandler(pingMongo: MongoPing): RequestHandler {
  return async (_req, res) => {
    try {
      await pingMongo();
      res.status(200).json({ status: 'ok', deps: { mongo: 'ok' } });
    } catch {
      res.status(503).json({ status: 'degraded', deps: { mongo: 'down' } });
    }
  };
}
