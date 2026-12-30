import type { Config } from '../config.js';
import { ConfigError } from './errors.js';
import { RecordedProvider } from './recorded.js';
import type { ModelProvider } from './types.js';

export type ProviderFactory = (conversationId: string) => ModelProvider;

/** Reads nothing from the environment; S4.2 replaces the claude/openai stubs. */
export function selectProvider(config: Pick<Config, 'MODEL_PROVIDER' | 'RECORDED_FIXTURE_DIR'>): ProviderFactory {
  switch (config.MODEL_PROVIDER) {
    case 'recorded':
      return (conversationId) =>
        new RecordedProvider({ fixtureDir: config.RECORDED_FIXTURE_DIR, conversationId });
    case 'claude':
    case 'openai':
      throw new ConfigError(
        'MODEL_PROVIDER',
        config.MODEL_PROVIDER,
        `provider "${config.MODEL_PROVIDER}" is not yet available`,
      );
    default:
      throw new ConfigError('MODEL_PROVIDER', String(config.MODEL_PROVIDER));
  }
}
