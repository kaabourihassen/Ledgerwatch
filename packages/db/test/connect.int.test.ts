import mongoose from 'mongoose';
import { afterAll, describe, expect, it, inject } from 'vitest';
import { connect, disconnect } from '../src/index.js';

// Each test file uses its own database so files stay isolated.
const DB_NAME = 'db_connect_int';

describe('connect() against MongoMemoryServer', () => {
  afterAll(async () => {
    await disconnect();
  });

  it('connects, round-trips one document and disconnects', async () => {
    const base = inject('MONGODB_URI_TEST').replace(/\/?(\?.*)?$/, '');
    const conn = await connect(`${base}/${DB_NAME}`, { mode: 'api' });
    expect(conn.connection.readyState).toBe(1);

    const coll = conn.connection.collection('docs');
    const { insertedId } = await coll.insertOne({ hello: 'world' });
    const found = await coll.findOne({ _id: insertedId });
    expect(found?.hello).toBe('world');
    expect(conn.connection.name).toBe(DB_NAME);

    await disconnect();
    expect(mongoose.connection.readyState).toBe(0);
  });
});
