import { loadConfig } from './config.js';
import { startHeartbeat } from './heartbeat.js';
import { appName } from './index.js';
import { connectMongo } from './mongo.js';

const { AGENT_HEARTBEAT_FILE, MONGO_URI } = loadConfig();
const mongo = connectMongo(MONGO_URI);
const stop = startHeartbeat(AGENT_HEARTBEAT_FILE, mongo.isUp);
console.log(`${appName} started`);

// The worker has no other work yet; keep the process alive until it is told to stop.
const keepAlive = setInterval(() => {}, 60_000);
for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.once(sig, () => {
    stop();
    clearInterval(keepAlive);
    void mongo.close().finally(() => process.exit(0));
  });
}
