import { writeFileSync } from 'node:fs';

export const HEARTBEAT_INTERVAL_MS = 10_000;

/**
 * Writes a timestamp to `file` every 10 s while `isMongoUp()` is true.
 * While it is false nothing is written, so the file goes stale. Returns a stop function.
 */
export function startHeartbeat(file: string, isMongoUp: () => boolean): () => void {
  const beat = (): void => {
    if (!isMongoUp()) return;
    try {
      writeFileSync(file, String(Date.now()));
    } catch {
      // A failed write leaves the file stale, which is what the probe reports.
    }
  };
  beat();
  const timer = setInterval(beat, HEARTBEAT_INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
