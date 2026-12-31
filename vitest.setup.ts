// Shared Vitest setup: tests never use model API keys or reach model providers (S4.1-AC3).
delete process.env.ANTHROPIC_API_KEY;
delete process.env.OPENAI_API_KEY;

const BLOCKED_HOSTS = new Set(['api.anthropic.com', 'api.openai.com']);
const realFetch = globalThis.fetch;

function hostOf(input: Parameters<typeof fetch>[0]): string {
  try {
    const url = typeof input === 'string' || input instanceof URL ? input : input.url;
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

globalThis.fetch = (async (input, init) => {
  const host = hostOf(input);
  if (BLOCKED_HOSTS.has(host)) {
    throw new Error(`Model network calls are not allowed in tests (blocked host: ${host})`);
  }
  return realFetch(input, init);
}) as typeof fetch;
