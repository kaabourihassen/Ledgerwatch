import { MongoClient } from 'mongodb';

export interface MongoState {
  isUp: () => boolean;
  close: () => Promise<void>;
}

/**
 * Connects and tracks the connection state from the driver's server heartbeat events:
 * up after a successful monitor check, down after a failed one.
 */
export function connectMongo(uri: string): MongoState {
  let up = false;
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000, heartbeatFrequencyMS: 5000 });
  client.on('serverHeartbeatSucceeded', () => {
    up = true;
  });
  client.on('serverHeartbeatFailed', () => {
    up = false;
  });
  client.on('close', () => {
    up = false;
  });
  client.connect().catch((err: Error) => {
    up = false;
    console.warn(`agent: mongo connect failed (${err.name})`);
  });
  return { isUp: () => up, close: () => client.close() };
}
