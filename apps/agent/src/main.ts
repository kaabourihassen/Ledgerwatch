import { loadConfig } from './config.js';
import { ConfigError } from './providers/errors.js';
import { selectProvider } from './providers/select.js';

function main(): void {
  // Config is validated first: before any database connection or job claiming.
  const config = loadConfig();
  selectProvider(config);
  // Database connection and job claiming are added by later tasks.
}

try {
  main();
} catch (e) {
  // Log only the error message; never environment values.
  console.error(e instanceof ConfigError ? e.message : 'Agent failed to start');
  process.exit(1);
}
