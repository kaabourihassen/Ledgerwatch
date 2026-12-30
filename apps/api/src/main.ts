import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { appName } from './index.js';
import { createMongoPing } from './mongo.js';

const { API_PORT, MONGO_URI } = loadConfig();
const mongo = createMongoPing(MONGO_URI);
const server = buildApp({ pingMongo: mongo.ping }).listen(API_PORT, () => {
  console.log(`${appName} listening on ${API_PORT}`);
});

for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.once(sig, () => {
    server.close(() => {
      void mongo.close().finally(() => process.exit(0));
    });
  });
}
