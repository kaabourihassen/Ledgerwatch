import { resolve } from 'node:path';
import { z } from 'zod';
import { ConfigError } from './providers/errors.js';

export const MODEL_PROVIDERS = ['recorded', 'claude', 'openai'] as const;

const defaultFixtureDir = resolve(import.meta.dirname, '../fixtures');
const DEFAULT_HEARTBEAT_FILE = '/tmp/agent-heartbeat';
const DEFAULT_MONGODB_URI = 'mongodb://localhost:27017/ledgerwatch';

const ConfigSchema = z.object({
  MODEL_PROVIDER: z.enum(MODEL_PROVIDERS).default('recorded'),
  RECORDED_FIXTURE_DIR: z.string().min(1).default(defaultFixtureDir),
  AGENT_HEARTBEAT_FILE: z.string().min(1).default(DEFAULT_HEARTBEAT_FILE),
  MONGODB_URI: z.string().min(1).default(DEFAULT_MONGODB_URI),
});

export type Config = z.infer<typeof ConfigSchema>;
export type AgentConfig = Config;

const blankToUndefined = (v: string | undefined): string | undefined =>
  v && v.trim() !== '' ? v.trim() : undefined; // empty counts as unset

/**
 * Parses only the variables this module owns; never reads or echoes API keys.
 * Throws ConfigError naming the offending variable and its rejected value
 * (MONGODB_URI is never echoed, since it may hold credentials).
 */
export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const input = {
    MODEL_PROVIDER: blankToUndefined(env.MODEL_PROVIDER),
    RECORDED_FIXTURE_DIR: blankToUndefined(env.RECORDED_FIXTURE_DIR),
    AGENT_HEARTBEAT_FILE: blankToUndefined(env.AGENT_HEARTBEAT_FILE),
    MONGODB_URI: blankToUndefined(env.MONGODB_URI),
  };
  const parsed = ConfigSchema.safeParse(input);
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  const variable = String(issue?.path[0] ?? 'config');
  const value = variable === 'MONGODB_URI' ? '<redacted>' : String(input[variable as keyof typeof input] ?? '');
  const reason =
    variable === 'MODEL_PROVIDER'
      ? `expected one of ${MODEL_PROVIDERS.join(', ')}`
      : (issue?.message ?? 'invalid value');
  throw new ConfigError(variable, value, reason);
}
