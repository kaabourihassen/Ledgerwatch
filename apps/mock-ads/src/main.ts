import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { appName } from './index.js';

const { MOCK_ADS_PORT } = loadConfig();
const server = buildApp().listen(MOCK_ADS_PORT, (err?: Error) => {
  if (err) {
    console.error(`${appName} failed to listen: ${(err as NodeJS.ErrnoException).code ?? err.name}`);
    process.exit(1);
  }
  console.log(`${appName} listening on ${MOCK_ADS_PORT}`);
});

for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.once(sig, () => {
    server.close(() => process.exit(0));
  });
}
