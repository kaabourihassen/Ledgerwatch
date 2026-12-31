import { loadConfig } from './config.js';
import { startHeartbeat } from './heartbeat.js';
import { appName } from './index.js';
import { connectMongo } from './mongo.js';
import { ConfigError } from './providers/errors.js';
import { selectProvider } from './providers/select.js';

function main(): void {
  // Config is validated first: before any database connection or job claiming.
  const config = loadConfig();
  selectProvider(config);

  const mongo = connectMongo(config.MONGODB_URI);
  const stop = startHeartbeat(config.AGENT_HEARTBEAT_FILE, mongo.isUp);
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
}

try {
  main();
} catch (e) {
  // Log only the error message; never environment values.
  console.error(e instanceof ConfigError ? e.message : 'Agent failed to start');
  process.exit(1);
}
