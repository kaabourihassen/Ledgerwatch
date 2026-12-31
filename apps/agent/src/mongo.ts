import { MongoClient } from 'mongodb';

export interface MongoState {
  isUp: () => boolean;
  close: () => Promise<void>;
}

/** The part of MongoClient the state tracker uses; injectable for tests. */
export interface MongoClientLike {
  on: (event: string, listener: () => void) => unknown;
  connect: () => Promise<unknown>;
  close: () => Promise<void>;
}

export const RETRY_DELAYS_MS = [1000, 2000, 5000, 10000];

/**
 * Connects and tracks the connection state from the driver's server heartbeat events:
 * up after a successful monitor check, down after a failed one.
 * A failed connect is retried with capped backoff until it succeeds or close() is called,
 * because the driver does not retry a failed first connect on its own.
 */
export function connectMongo(
  uri: string,
  createClient: () => MongoClientLike = () =>
    new MongoClient(uri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      heartbeatFrequencyMS: 5000,
    }),
): MongoState {
  let up = false;
  let closed = false;
  let attempt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const client = createClient();
  client.on('serverHeartbeatSucceeded', () => {
    up = true;
  });
  client.on('serverHeartbeatFailed', () => {
    up = false;
  });
  client.on('close', () => {
    up = false;
  });

  const tryConnect = (): void => {
    if (closed) return;
    client.connect().then(
      () => {
        attempt = 0;
      },
      (err: Error) => {
        up = false;
        console.warn(`agent: mongo connect failed (${err.name})`);
        if (closed) return;
        const delay = RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)];
        attempt += 1;
        timer = setTimeout(tryConnect, delay);
      },
    );
  };
  tryConnect();

  return {
    isUp: () => up,
    close: () => {
      closed = true;
      if (timer) clearTimeout(timer);
      return client.close();
    },
  };
}
