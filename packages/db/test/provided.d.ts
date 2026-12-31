import 'vitest';

declare module 'vitest' {
  export interface ProvidedContext {
    MONGODB_URI_TEST: string;
  }
}
