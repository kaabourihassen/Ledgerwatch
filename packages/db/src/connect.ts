import mongoose from 'mongoose';
import type { Mongoose } from 'mongoose';
import { ConfigError } from './errors.js';

export type ConnectMode = 'api' | 'agent' | 'seed';

export interface ConnectOptions {
  mode: ConnectMode;
  /** Defaults to 5000 ms. Must be a positive finite number. */
  serverSelectionTimeoutMS?: number;
}

export const DEFAULT_SERVER_SELECTION_TIMEOUT_MS = 5000;

const SENSITIVE_QUERY_OPTION =
  /\b(tlsCertificateKeyFilePassword|proxyPassword|authMechanismProperties|password|pwd)=[^&\s)]+/gi;

/** Replaces credentials and any occurrence of the raw URI in a message. */
export function redactUri(text: string, uri?: string): string {
  let out = text;
  if (uri) {
    const trimmed = uri.trim();
    out = out.split(trimmed).join('<redacted-uri>');
    const match = /^[a-z][a-z0-9+.-]*:\/\/([^/?#]*)@/i.exec(trimmed);
    const userinfo = match?.[1];
    if (userinfo) {
      out = out.split(userinfo).join('<redacted>');
      for (const part of userinfo.split(':')) {
        if (part.length > 0) {
          out = out.split(part).join('<redacted>');
          try {
            out = out.split(decodeURIComponent(part)).join('<redacted>');
          } catch {
            // not URI-encoded; ignore
          }
        }
      }
    }
  }
  return out
    .replace(/(:\/\/)[^/\s@]+@/g, '$1<redacted>@')
    .replace(SENSITIVE_QUERY_OPTION, '$1=<redacted>');
}

export async function connect(uri: string | undefined, opts: ConnectOptions): Promise<Mongoose> {
  if (typeof uri !== 'string' || uri.trim() === '') {
    throw new ConfigError('MONGODB_URI', 'MONGODB_URI is required and must not be empty');
  }
  const timeout = opts.serverSelectionTimeoutMS ?? DEFAULT_SERVER_SELECTION_TIMEOUT_MS;
  if (typeof timeout !== 'number' || !Number.isFinite(timeout) || timeout <= 0) {
    throw new ConfigError(
      'serverSelectionTimeoutMS',
      'serverSelectionTimeoutMS must be a positive finite number',
    );
  }
  const trimmed = uri.trim();
  return mongoose
    .connect(trimmed, {
      serverSelectionTimeoutMS: timeout,
      appName: `ledgerwatch-${opts.mode}`,
    })
    .catch((error: unknown) => {
      const raw = error instanceof Error ? error.message : String(error);
      const message = redactUri(raw, trimmed);
      // The original error may embed the URI, so it is not chained as `cause`;
      // a redacted copy is attached instead.
      throw new Error(`MongoDB connection failed (${opts.mode}): ${message}`, {
        cause: new Error(message),
      });
    });
}

/** Closes the default connection. Safe to call repeatedly. */
export async function disconnect(): Promise<void> {
  await mongoose.disconnect();
}
