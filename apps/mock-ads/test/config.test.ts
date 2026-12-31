import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

describe('config', () => {
  it('defaults the port when unset or empty', () => {
    expect(loadConfig({}).MOCK_ADS_PORT).toBe(4010);
    expect(loadConfig({ MOCK_ADS_PORT: '' }).MOCK_ADS_PORT).toBe(4010);
  });
  it('honours an explicit port', () => {
    expect(loadConfig({ MOCK_ADS_PORT: '5000' }).MOCK_ADS_PORT).toBe(5000);
  });
  it('rejects an invalid port', () => {
    expect(() => loadConfig({ MOCK_ADS_PORT: 'abc' })).toThrow();
    expect(() => loadConfig({ MOCK_ADS_PORT: '70000' })).toThrow();
  });
});
