import mongoose from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfigError, connect, disconnect, redactUri } from '../src/index.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('connect() fail-fast URI check', () => {
  it.each([undefined, '', '   '])('rejects %j with ConfigError naming MONGODB_URI', async (uri) => {
    const spy = vi.spyOn(mongoose, 'connect');
    const error = await connect(uri, { mode: 'api' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConfigError);
    expect((error as ConfigError).variable).toBe('MONGODB_URI');
    expect((error as ConfigError).message).toContain('MONGODB_URI');
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('connect() options', () => {
  it('resolves to the mongoose instance and defaults serverSelectionTimeoutMS to 5000', async () => {
    const spy = vi.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    await expect(connect('mongodb://localhost/db', { mode: 'seed' })).resolves.toBe(mongoose);
    expect(spy).toHaveBeenCalledWith(
      'mongodb://localhost/db',
      expect.objectContaining({ serverSelectionTimeoutMS: 5000 }),
    );
  });

  it('allows overriding serverSelectionTimeoutMS', async () => {
    const spy = vi.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    await connect('mongodb://localhost/db', { mode: 'agent', serverSelectionTimeoutMS: 250 });
    expect(spy).toHaveBeenCalledWith(
      'mongodb://localhost/db',
      expect.objectContaining({ serverSelectionTimeoutMS: 250 }),
    );
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid serverSelectionTimeoutMS %j without connecting',
    async (value) => {
      const spy = vi.spyOn(mongoose, 'connect');
      const error = await connect('mongodb://localhost/db', {
        mode: 'api',
        serverSelectionTimeoutMS: value,
      }).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ConfigError);
      expect((error as ConfigError).variable).toBe('serverSelectionTimeoutMS');
      expect(spy).not.toHaveBeenCalled();
    },
  );
});

describe('credential redaction', () => {
  it('does not leak the password or the URI in connection errors', async () => {
    const uri = 'mongodb://user:pass@host/db';
    vi.spyOn(mongoose, 'connect').mockRejectedValue(new Error(`failed to reach ${uri} (pass)`));
    const error = (await connect(uri, { mode: 'api' }).catch((e: unknown) => e)) as Error;
    expect(error).toBeInstanceOf(Error);
    expect(error.message).not.toContain('pass');
    expect(error.message).not.toContain(uri);
  });

  it('redacts userinfo even when the URI is not provided', () => {
    expect(redactUri('x mongodb://a:b@h/d y')).not.toContain('a:b');
  });

  it('redacts secrets passed as query-string options', () => {
    const text = redactUri(
      'bad mongodb://h/db?tlsCertificateKeyFilePassword=qsSecret&proxyPassword=pp1&x=1',
    );
    expect(text).not.toContain('qsSecret');
    expect(text).not.toContain('pp1');
    expect(text).toContain('x=1');
  });
});

describe('disconnect()', () => {
  it('closes the connection by delegating to mongoose.disconnect', async () => {
    const spy = vi.spyOn(mongoose, 'disconnect').mockResolvedValue(undefined);
    await disconnect();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('can be called twice safely', async () => {
    await expect(disconnect()).resolves.toBeUndefined();
    await expect(disconnect()).resolves.toBeUndefined();
    expect(mongoose.connection.readyState).toBe(0);
  });
});

describe('connect() against an unreachable server (real driver, no MongoDB needed)', () => {
  afterEach(async () => {
    await disconnect();
  });

  it('rejects within the timeout and leaks no credentials', async () => {
    const uri = 'mongodb://user:s3cr%40t@127.0.0.1:1/db';
    const started = Date.now();
    const error = (await connect(uri, { mode: 'api', serverSelectionTimeoutMS: 200 }).catch(
      (e: unknown) => e,
    )) as Error;
    expect(Date.now() - started).toBeLessThan(4000);
    expect(error).toBeInstanceOf(Error);
    const text = [error.message, String(error.cause), error.stack ?? ''].join('\n');
    for (const secret of ['s3cr', 's3cr@t', 's3cr%40t', uri]) {
      expect(text).not.toContain(secret);
    }
  });
});
