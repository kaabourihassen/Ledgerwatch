import { run } from './healthcheck.js';

// Always exits: this file has no import guard, so it cannot fail open.
process.exit(run());
