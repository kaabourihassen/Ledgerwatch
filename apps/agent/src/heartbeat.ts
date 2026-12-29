import { renameSync, writeFileSync } from 'node:fs';

export const HEARTBEAT_INTERVAL_MS = 10_000;

/**
 * Writes a timestamp to `file` every 10 s while `isMongoUp()` is true.
 * While it is false (or throws) nothing is written, so the file goes stale. Returns a stop function.
 * The write goes to a temp file first and is renamed into place, so a probe never reads a partial file.
 */
export function startHeartbeat(file: string, isMongoUp: () => boolean): () => void {
  const beat = (): void => {
    try {
      if (!isMongoUp()) return;
      const tmp = `${file}.tmp`;
      writeFileSync(tmp, String(Date.now()));
      renameSync(tmp, file);
    } catch {
      // A failed check or write leaves the file stale, which is what the probe reports.
    }
  };
  beat();
  const timer = setInterval(beat, HEARTBEAT_INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
