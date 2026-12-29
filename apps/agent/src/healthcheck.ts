import { readFileSync } from 'node:fs';
import { loadConfig } from './config.js';

export const MAX_AGE_MS = 30_000;

/** Returns 0 if the heartbeat file holds a timestamp younger than 30 s, else 1. */
export function checkHeartbeat(file: string, now: number = Date.now()): 0 | 1 {
  try {
    const raw = readFileSync(file, 'utf8').trim();
    if (raw === '') return 1;
    const ts = Number(raw);
    if (!Number.isFinite(ts)) return 1;
    const age = now - ts;
    return age >= 0 && age < MAX_AGE_MS ? 0 : 1;
  } catch {
    return 1;
  }
}

/** Exit code for the CLI; any failure (including a bad config) is unhealthy. */
export function run(env: NodeJS.ProcessEnv = process.env): 0 | 1 {
  try {
    return checkHeartbeat(loadConfig(env).AGENT_HEARTBEAT_FILE);
  } catch {
    return 1;
  }
}
