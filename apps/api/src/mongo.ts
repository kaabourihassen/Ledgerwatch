import { MongoClient } from 'mongodb';
import type { MongoPing } from './routes/health.js';

/** Connects lazily; the ping fails fast (driver-level timeouts) when Mongo is unreachable. */
export function createMongoPing(uri: string): { ping: MongoPing; close: () => Promise<void> } {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 1500, connectTimeoutMS: 1500 });
  return {
    ping: async () => {
      await client.connect();
      await client.db().command({ ping: 1 });
    },
    close: () => client.close(),
  };
}
