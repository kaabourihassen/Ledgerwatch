export class RecordedProviderExhausted extends Error {
  constructor(
    readonly conversationId: string,
    readonly callIndex: number,
    readonly stepCount: number,
  ) {
    super(
      `Recorded fixture "${conversationId}" exhausted: call ${callIndex} but only ${stepCount} step(s) recorded`,
    );
    this.name = 'RecordedProviderExhausted';
  }
}

/** The message carries only the status and a caller-supplied summary; never headers or keys. */
export class ProviderHttpError extends Error {
  constructor(
    readonly status: number,
    readonly retriable: boolean,
    summary = '',
  ) {
    super(`Provider HTTP error ${status}${summary ? `: ${summary}` : ''}`);
    this.name = 'ProviderHttpError';
  }
}

export class ConfigError extends Error {
  constructor(
    readonly variable: string,
    readonly value: string,
    reason = 'invalid value',
  ) {
    super(`Config ${variable}: ${reason} (got ${JSON.stringify(value)})`);
    this.name = 'ConfigError';
  }
}
