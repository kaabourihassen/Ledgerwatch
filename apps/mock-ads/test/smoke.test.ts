import { describe, expect, it } from 'vitest';
import { appName } from '../src/index.js';

describe('mock-ads smoke', () => {
  it('identifies the app', () => {
    expect(appName).toBe('mock-ads');
  });
});
