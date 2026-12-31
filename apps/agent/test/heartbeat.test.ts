import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../src/config.js';
import { checkHeartbeat, run } from '../src/healthcheck.js';
import { startHeartbeat } from '../src/heartbeat.js';

let dir: string;
let file: string;

beforeEach(() => {
  vi.useFakeTimers();
  dir = mkdtempSync(join(tmpdir(), 'hb-'));
  file = join(dir, 'hb');
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

describe('config', () => {
  it('defaults the heartbeat file and mongo uri when unset or empty', () => {
    expect(loadConfig({}).AGENT_HEARTBEAT_FILE).toBe('/tmp/agent-heartbeat');
    expect(loadConfig({ AGENT_HEARTBEAT_FILE: '' }).AGENT_HEARTBEAT_FILE).toBe('/tmp/agent-heartbeat');
    expect(loadConfig({ MONGODB_URI: '' }).MONGODB_URI).toBe('mongodb://localhost:27017/ledgerwatch');
  });
  it('honours an explicit value', () => {
    expect(loadConfig({ AGENT_HEARTBEAT_FILE: '/x/y' }).AGENT_HEARTBEAT_FILE).toBe('/x/y');
  });
});

describe('healthcheck', () => {
  it('exits 0 on a fresh heartbeat', () => {
    writeFileSync(file, String(Date.now()));
    expect(checkHeartbeat(file)).toBe(0);
  });
  it('exits 1 when stale', () => {
    writeFileSync(file, String(Date.now()));
    vi.advanceTimersByTime(30_000);
    expect(checkHeartbeat(file)).toBe(1);
  });
  it('exits 1 when missing', () => {
    expect(checkHeartbeat(join(dir, 'none'))).toBe(1);
  });
  it('exits 1 on an empty file', () => {
    writeFileSync(file, '');
    expect(checkHeartbeat(file)).toBe(1);
  });
  it('run() returns 0, 1, 1 for a fresh, stale and missing file', () => {
    writeFileSync(file, String(Date.now()));
    expect(run({ AGENT_HEARTBEAT_FILE: file })).toBe(0);
    vi.advanceTimersByTime(31_000);
    expect(run({ AGENT_HEARTBEAT_FILE: file })).toBe(1);
    expect(run({ AGENT_HEARTBEAT_FILE: join(dir, 'none') })).toBe(1);
  });
});

describe('startHeartbeat', () => {
  it('beats every 10 s while mongo is up and stops when it is lost', () => {
    let up = true;
    const stop = startHeartbeat(file, () => up);
    vi.advanceTimersByTime(10_000);
    expect(checkHeartbeat(file)).toBe(0);
    // Well past the 30 s window: only the repeating tick can keep it fresh.
    vi.advanceTimersByTime(60_000);
    expect(checkHeartbeat(file)).toBe(0);
    up = false;
    // The last beat is still younger than 30 s, so the file is fresh for now ...
    vi.advanceTimersByTime(20_000);
    expect(checkHeartbeat(file)).toBe(0);
    // ... and stale once 30 s pass with no new beat.
    vi.advanceTimersByTime(10_000);
    expect(checkHeartbeat(file)).toBe(1);
    stop();
  });
  it('treats a throwing isMongoUp as down without crashing', () => {
    const stop = startHeartbeat(file, () => {
      throw new Error('boom');
    });
    expect(checkHeartbeat(file)).toBe(1);
    expect(() => vi.advanceTimersByTime(10_000)).not.toThrow();
    expect(checkHeartbeat(file)).toBe(1);
    stop();
  });
  it('logs a write failure once, with the error code only', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const stop = startHeartbeat(join(dir, 'missing-dir', 'hb'), () => true);
    vi.advanceTimersByTime(30_000);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0])).toContain('ENOENT');
    expect(String(warn.mock.calls[0])).not.toContain(dir);
    stop();
  });
});
