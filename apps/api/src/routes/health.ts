import type { RequestHandler } from 'express';

export type MongoPing = () => Promise<void>;

export const PING_TIMEOUT_MS = 2000;

function withTimeout(p: Promise<void>, ms: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('ping timeout')), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

/** Deliberately returns fixed strings only: no env values, URIs or error text. */
export function healthHandler(pingMongo: MongoPing, timeoutMs = PING_TIMEOUT_MS): RequestHandler {
  return async (_req, res) => {
    try {
      await withTimeout(Promise.resolve().then(pingMongo), timeoutMs);
      res.status(200).json({ status: 'ok', deps: { mongo: 'ok' } });
    } catch (err) {
      // Server-side only, and only the error name (never its message, which may hold a URI).
      const reason = err instanceof Error && err.message === 'ping timeout' ? 'timeout' : (err as Error)?.name ?? 'unknown';
      console.warn(`healthz: mongo ping failed (${reason})`);
      res.status(503).json({ status: 'degraded', deps: { mongo: 'down' } });
    }
  };
}
