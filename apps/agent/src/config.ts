import { resolve } from 'node:path';
import { z } from 'zod';
import { ConfigError } from './providers/errors.js';

export const MODEL_PROVIDERS = ['recorded', 'claude', 'openai'] as const;

const defaultFixtureDir = resolve(import.meta.dirname, '../fixtures');

const ConfigSchema = z.object({
  MODEL_PROVIDER: z.enum(MODEL_PROVIDERS).default('recorded'),
  RECORDED_FIXTURE_DIR: z.string().min(1).default(defaultFixtureDir),
});

export type Config = z.infer<typeof ConfigSchema>;

/**
 * Parses only the variables this module owns; never reads or echoes API keys.
 * Throws ConfigError naming the offending variable and its rejected value.
 */
export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const input = {
    MODEL_PROVIDER: env.MODEL_PROVIDER || undefined, // empty counts as unset
    RECORDED_FIXTURE_DIR: env.RECORDED_FIXTURE_DIR || undefined,
  };
  const parsed = ConfigSchema.safeParse(input);
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  const variable = String(issue?.path[0] ?? 'config');
  const value = String(input[variable as keyof typeof input] ?? '');
  const reason =
    variable === 'MODEL_PROVIDER'
      ? `expected one of ${MODEL_PROVIDERS.join(', ')}`
      : (issue?.message ?? 'invalid value');
  throw new ConfigError(variable, value, reason);
}
