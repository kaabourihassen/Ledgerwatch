import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connectMongo, type MongoClientLike } from '../src/mongo.js';

class FakeClient extends EventEmitter implements MongoClientLike {
  connects = 0;
  failures: number;
  constructor(failures: number) {
    super();
    this.failures = failures;
  }
  connect(): Promise<void> {
    this.connects += 1;
    if (this.failures > 0) {
      this.failures -= 1;
      return Promise.reject(new Error('refused'));
    }
    return Promise.resolve();
  }
  close(): Promise<void> {
    this.emit('close');
    return Promise.resolve();
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('connectMongo', () => {
  it('goes up and down with heartbeat events and close', async () => {
    const c = new FakeClient(0);
    const m = connectMongo('mongodb://x', () => c);
    expect(m.isUp()).toBe(false);
    c.emit('serverHeartbeatSucceeded');
    expect(m.isUp()).toBe(true);
    c.emit('serverHeartbeatFailed');
    expect(m.isUp()).toBe(false);
    c.emit('serverHeartbeatSucceeded');
    await m.close();
    expect(m.isUp()).toBe(false);
  });

  it('retries after a failed first connect and recovers', async () => {
    const c = new FakeClient(2);
    const m = connectMongo('mongodb://x', () => c);
    await vi.advanceTimersByTimeAsync(0);
    expect(c.connects).toBe(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(c.connects).toBe(2);
    await vi.advanceTimersByTimeAsync(2000);
    expect(c.connects).toBe(3);
    c.emit('serverHeartbeatSucceeded');
    expect(m.isUp()).toBe(true);
    await vi.advanceTimersByTimeAsync(60000);
    expect(c.connects).toBe(3);
    await m.close();
  });

  it('stops retrying after close()', async () => {
    const c = new FakeClient(100);
    const m = connectMongo('mongodb://x', () => c);
    await vi.advanceTimersByTimeAsync(0);
    await m.close();
    await vi.advanceTimersByTimeAsync(60000);
    expect(c.connects).toBe(1);
  });
});
