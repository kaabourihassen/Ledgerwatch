import { buildApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const app = buildApp(config);

const server = app.listen(config.port, config.host, (err?: Error) => {
  if (err) {
    console.error(`mock-ads failed to listen: ${err.message}`);
    process.exit(1);
  }
  console.log(`mock-ads listening on ${config.host}:${config.port}`);
});

// ADR-002: close the HTTP server on SIGTERM and SIGINT.
for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.once(sig, () => {
    server.close(() => process.exit(0));
  });
}
