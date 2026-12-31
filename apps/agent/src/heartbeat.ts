import { renameSync, writeFileSync } from 'node:fs';

export const HEARTBEAT_INTERVAL_MS = 10_000;

/**
 * Writes a timestamp to `file` every 10 s while `isMongoUp()` is true.
 * While it is false (or throws) nothing is written, so the file goes stale. Returns a stop function.
 * The write goes to a temp file first and is renamed into place, so a probe never reads a partial file.
 * A write failure is logged (error code only) when it starts and when it clears.
 */
export function startHeartbeat(file: string, isMongoUp: () => boolean): () => void {
  let writeFailing = false;
  const beat = (): void => {
    try {
      if (!isMongoUp()) return;
    } catch {
      return;
    }
    try {
      const tmp = `${file}.tmp`;
      writeFileSync(tmp, String(Date.now()));
      renameSync(tmp, file);
      if (writeFailing) console.warn('heartbeat: write recovered');
      writeFailing = false;
    } catch (err) {
      if (!writeFailing) {
        console.warn(`heartbeat: cannot write heartbeat file (${(err as NodeJS.ErrnoException).code ?? 'unknown'})`);
      }
      writeFailing = true;
    }
  };
  beat();
  const timer = setInterval(beat, HEARTBEAT_INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
