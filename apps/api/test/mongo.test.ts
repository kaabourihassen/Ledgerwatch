import { describe, expect, it } from 'vitest';
import { createMongoPing } from '../src/mongo.js';

describe('createMongoPing (real adapter, unreachable server)', () => {
  it('rejects quickly, repeatedly, without hanging', async () => {
    const { ping, close } = createMongoPing('mongodb://127.0.0.1:1/x');
    const t0 = Date.now();
    await expect(ping()).rejects.toBeDefined();
    await expect(ping()).rejects.toBeDefined();
    expect(Date.now() - t0).toBeLessThan(6000);
    await close();
  }, 10000);
});
