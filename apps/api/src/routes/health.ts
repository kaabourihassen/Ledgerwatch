import type { RequestHandler } from 'express';

export type MongoPing = () => Promise<void>;

export const PING_TIMEOUT_MS = 2000;

export class PingTimeoutError extends Error {
  constructor() {
    super('ping timeout');
    this.name = 'PingTimeoutError';
  }
}

function withTimeout(p: Promise<void>, ms: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new PingTimeoutError()), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Deliberately returns fixed strings only: no env values, URIs or error text.
 * Concurrent requests share one in-flight ping, so probes cannot pile up database traffic.
 */
export function healthHandler(pingMongo: MongoPing, timeoutMs = PING_TIMEOUT_MS): RequestHandler {
  let inFlight: Promise<void> | undefined;
  const ping = (): Promise<void> => {
    if (!inFlight) {
      inFlight = withTimeout(Promise.resolve().then(pingMongo), timeoutMs).finally(() => {
        inFlight = undefined;
      });
    }
    return inFlight;
  };
  return async (_req, res) => {
    try {
      await ping();
      res.status(200).json({ status: 'ok', deps: { mongo: 'ok' } });
    } catch (err) {
      // Server-side only, and only the error name (never its message, which may hold a URI).
      const reason = err instanceof PingTimeoutError ? 'timeout' : ((err as Error)?.name ?? 'unknown');
      console.warn(`healthz: mongo ping failed (${reason})`);
      res.status(503).json({ status: 'degraded', deps: { mongo: 'down' } });
    }
  };
}
