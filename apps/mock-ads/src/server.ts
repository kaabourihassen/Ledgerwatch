import { buildApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const app = buildApp(config);

app.listen(config.port, config.host, (err?: Error) => {
  if (err) {
    console.error(`mock-ads failed to listen: ${err.message}`);
    process.exit(1);
  }
  console.log(`mock-ads listening on ${config.host}:${config.port}`);
});
