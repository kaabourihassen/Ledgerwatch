import type { TestProject } from 'vitest/node';
import { startMongo } from './mongo.js';

declare module 'vitest' {
  export interface ProvidedContext {
    MONGODB_URI_TEST: string;
  }
}

/** One MongoMemoryServer per run; tests read the URI with inject('MONGODB_URI_TEST'). */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const server = await startMongo();
  project.provide('MONGODB_URI_TEST', server.getUri());
  return async () => {
    await server.stop();
  };
}
