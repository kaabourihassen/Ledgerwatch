import { z } from 'zod';

const DEFAULT_PORT = 4000;
const DEFAULT_MONGO_URI = 'mongodb://localhost:27017/ledgerwatch';

const schema = z.object({
  // An empty value (as in .env.example) falls back to the default.
  API_PORT: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== '' ? v.trim() : String(DEFAULT_PORT)))
    .pipe(z.string().regex(/^\d+$/))
    .transform(Number)
    .pipe(z.number().int().min(1).max(65535)),
  MONGO_URI: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== '' ? v.trim() : DEFAULT_MONGO_URI)),
});

export type ApiConfig = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  return schema.parse(env);
}
