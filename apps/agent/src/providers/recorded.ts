import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RecordedFixture } from './fixture.js';
import { RecordedProviderExhausted } from './errors.js';
import type { CompletionRequest, CompletionResponse, ModelProvider } from './types.js';

export interface RecordedProviderOptions {
  fixtureDir: string;
  conversationId: string;
}

/** Replays a recorded fixture. No network, no environment access. */
export class RecordedProvider implements ModelProvider {
  readonly name = 'recorded';
  readonly captured: readonly CompletionRequest[] = [];
  private readonly fixture: RecordedFixture;
  private readonly conversationId: string;
  private calls = 0;

  constructor(opts: RecordedProviderOptions) {
    this.conversationId = opts.conversationId;
    if (!/^[A-Za-z0-9._-]+$/.test(opts.conversationId) || opts.conversationId.includes('..')) {
      throw new Error(`Invalid conversationId "${opts.conversationId}"`);
    }
    const path = join(opts.fixtureDir, `${opts.conversationId}.json`);
    const where = `fixture "${path}" (conversationId "${opts.conversationId}")`;
    let raw: string;
    try {
      raw = readFileSync(path, 'utf8');
    } catch (e) {
      throw new Error(`Cannot read ${where}: ${(e as Error).message}`, { cause: e });
    }
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch (e) {
      throw new Error(`Invalid JSON in ${where}: ${(e as Error).message}`, { cause: e });
    }
    const parsed = RecordedFixture.safeParse(json);
    if (!parsed.success) {
      throw new Error(`Schema-invalid ${where}: ${parsed.error.message}`, { cause: parsed.error });
    }
    this.fixture = parsed.data;
  }

  complete(req: CompletionRequest): Promise<CompletionResponse> {
    const index = this.calls++;
    (this.captured as CompletionRequest[]).push(structuredClone(req));
    const step = this.fixture.steps[index];
    if (!step) {
      return Promise.reject(
        new RecordedProviderExhausted(this.conversationId, index, this.fixture.steps.length),
      );
    }
    return Promise.resolve({
      ...structuredClone(step.response),
      model: this.fixture.model,
    } as CompletionResponse);
  }
}
