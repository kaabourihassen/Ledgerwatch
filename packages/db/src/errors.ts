/** Thrown when required configuration is missing or invalid. Names the variable. */
export class ConfigError extends Error {
  readonly variable: string;

  constructor(variable: string, message?: string) {
    super(message ?? `Missing or invalid configuration: ${variable}`);
    this.name = 'ConfigError';
    this.variable = variable;
  }
}
