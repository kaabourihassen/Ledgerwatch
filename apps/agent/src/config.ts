import { z } from 'zod';

const schema = z.object({
  AGENT_HEARTBEAT_FILE: z.string().min(1).default('/tmp/agent-heartbeat'),
});

export type AgentConfig = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AgentConfig {
  return schema.parse(env);
}
