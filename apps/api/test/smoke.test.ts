import { describe, expect, it } from 'vitest';
import { appName } from '../src/index.js';

describe('api smoke', () => {
  it('identifies the app', () => {
    expect(appName).toBe('api');
  });
});
