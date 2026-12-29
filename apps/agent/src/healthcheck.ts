import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadConfig } from './config.js';

export const MAX_AGE_MS = 30_000;

/** Returns 0 if the heartbeat file holds a timestamp younger than 30 s, else 1. */
export function checkHeartbeat(file: string, now: number = Date.now()): 0 | 1 {
  try {
    const ts = Number(readFileSync(file, 'utf8').trim());
    if (!Number.isFinite(ts)) return 1;
    const age = now - ts;
    return age >= 0 && age < MAX_AGE_MS ? 0 : 1;
  } catch {
    return 1;
  }
}

function run(): 0 | 1 {
  try {
    return checkHeartbeat(loadConfig().AGENT_HEARTBEAT_FILE);
  } catch {
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(run());
}
