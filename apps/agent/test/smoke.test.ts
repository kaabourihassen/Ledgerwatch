import { describe, expect, it } from 'vitest';
import { appName } from '../src/index.js';

describe('agent smoke', () => {
  it('identifies the app', () => {
    expect(appName).toBe('agent');
  });
});
