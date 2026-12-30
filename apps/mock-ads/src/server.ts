import { buildApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const app = buildApp(config);

app.listen(config.port, config.host, () => {
  console.log(`mock-ads listening on ${config.host}:${config.port}`);
});
