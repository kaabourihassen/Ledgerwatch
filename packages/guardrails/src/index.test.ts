import { describe, expect, it } from 'vitest';
import * as barrel from './index.js';

describe('@ledgerwatch/guardrails', () => {
  it('loads an empty barrel', () => {
    expect(Object.keys(barrel)).toEqual([]);
  });
});
