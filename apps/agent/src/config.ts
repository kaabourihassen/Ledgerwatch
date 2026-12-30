import { z } from 'zod';

const DEFAULT_HEARTBEAT_FILE = '/tmp/agent-heartbeat';
const DEFAULT_MONGO_URI = 'mongodb://localhost:27017/ledgerwatch';

const schema = z.object({
  // An empty value (as in .env.example) falls back to the default.
  AGENT_HEARTBEAT_FILE: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== '' ? v : DEFAULT_HEARTBEAT_FILE)),
  MONGO_URI: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== '' ? v.trim() : DEFAULT_MONGO_URI)),
});

export type AgentConfig = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AgentConfig {
  return schema.parse(env);
}
