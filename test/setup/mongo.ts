import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** MongoDB server version pinned in the root package.json (config.mongodbMemoryServer.version). */
export function pinnedMongoVersion(): string {
  const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
    config?: { mongodbMemoryServer?: { version?: string } };
  };
  const version = pkg.config?.mongodbMemoryServer?.version;
  if (!version) throw new Error('config.mongodbMemoryServer.version is missing in package.json');
  return version;
}

export const MISSING_BINARY_MESSAGE =
  'MongoDB binary not found in the cache. It is downloaded by `npm ci` (postinstall); run `npm ci` and retry. Tests never download it.';

/**
 * Starts an in-memory MongoDB using only the binary fetched at install time.
 * Runtime download is always disabled; a missing binary fails fast.
 * `version` defaults to the pinned version (override is for the harness test only).
 */
export async function startMongo(version: string = pinnedMongoVersion()): Promise<MongoMemoryServer> {
  process.env.MONGOMS_RUNTIME_DOWNLOAD = 'false';
  process.env.MONGOMS_PREFER_GLOBAL_PATH = 'false';
  try {
    return await MongoMemoryServer.create({
      binary: { version },
      instance: { launchTimeout: 8000 },
    });
  } catch (error) {
    // Only the "no binary and download disabled" failure is rewritten; others (e.g. a missing
    // system library) keep their own message.
    if (error instanceof Error && /could not find an valid binary path/.test(error.message)) {
      throw new Error(MISSING_BINARY_MESSAGE, { cause: error });
    }
    throw error;
  }
}
