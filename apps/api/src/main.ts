import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { appName } from './index.js';
import { createMongoPing } from './mongo.js';

const { API_PORT, MONGODB_URI } = loadConfig();
const mongo = createMongoPing(MONGODB_URI);
const server = buildApp({ pingMongo: mongo.ping }).listen(API_PORT, (err?: Error) => {
  if (err) {
    // Log only the error code, never the message (it may contain connection details).
    console.error(`${appName} failed to listen: ${(err as NodeJS.ErrnoException).code ?? err.name}`);
    process.exit(1);
  }
  console.log(`${appName} listening on ${API_PORT}`);
});

for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.once(sig, () => {
    server.close(() => {
      void mongo.close().finally(() => process.exit(0));
    });
  });
}
