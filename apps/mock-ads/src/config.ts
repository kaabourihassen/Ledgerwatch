import { z } from 'zod';
import { DEFAULT_ANCHOR_DATE } from './seed/seed.js';
import { addDays } from './seed/dates.js';

const isRealDate = (value: string): boolean => {
  try {
    addDays(value, 0);
    return true;
  } catch {
    return false;
  }
};

const EnvSchema = z.object({
  PORT: z
    .string()
    .regex(/^\d+$/, 'must be an integer')
    .transform(Number)
    .pipe(z.number().int().min(0).max(65535))
    .default(4010),
  HOST: z.string().min(1).default('0.0.0.0'),
  MOCK_ADS_ANCHOR_DATE: z
    .string()
    .refine(isRealDate, 'must be a valid YYYY-MM-DD calendar date')
    .default(DEFAULT_ANCHOR_DATE),
});

export interface Config {
  port: number;
  host: string;
  anchorDate: string;
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

/** Parse an env-like record. Throws ConfigError naming each invalid variable. */
export function parseConfig(env: Record<string, string | undefined>): Config {
  const get = (key: string): string | undefined => (env[key] === '' ? undefined : env[key]);
  const result = EnvSchema.safeParse({
    PORT: get('PORT'),
    HOST: get('HOST'),
    MOCK_ADS_ANCHOR_DATE: get('MOCK_ADS_ANCHOR_DATE'),
  });
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new ConfigError(`Invalid configuration: ${details}`);
  }
  const { PORT, HOST, MOCK_ADS_ANCHOR_DATE } = result.data;
  return { port: PORT, host: HOST, anchorDate: MOCK_ADS_ANCHOR_DATE };
}

/** Parse process.env; on failure print the error and exit non-zero. */
export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  try {
    return parseConfig(env);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
