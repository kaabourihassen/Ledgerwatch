import { z } from 'zod';

const DEFAULT_PORT = 4010;

const schema = z.object({
  // An empty value (as in .env.example) falls back to the default.
  MOCK_ADS_PORT: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== '' ? Number(v.trim()) : DEFAULT_PORT))
    .pipe(z.number().int().min(1).max(65535)),
});

export type MockAdsConfig = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): MockAdsConfig {
  return schema.parse(env);
}
