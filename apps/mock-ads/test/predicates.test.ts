import { describe, expect, it } from 'vitest';
import {
  isConversionCollapse,
  isOverBudget,
  isSpendSpike,
} from '../src/seed/seed.js';
import type { Campaign, DailyMetric } from '../src/seed/types.js';

const row = (i: number, over: Partial<DailyMetric> = {}): DailyMetric => ({
  date: `d${i}`,
  spendMinor: 1000,
  clicks: 1000,
  conversions: 100,
  conversionValueMinor: 5000,
  ...over,
});

/** 28 base rows; `tail(i)` overrides the last `n` rows. */
function campaign(n: number, tail: Partial<DailyMetric>, budget = 5000): Campaign {
  return {
    id: 'x',
    name: 'x',
    status: 'ACTIVE',
    dailyBudgetMinor: budget,
    metrics: Array.from({ length: 28 }, (_, i) => row(i, i >= 28 - n ? tail : {})),
  };
}

describe('isSpendSpike thresholds', () => {
  it('is true at exactly 2x and false just below', () => {
    expect(isSpendSpike(campaign(3, { spendMinor: 2000 }))).toBe(true);
    expect(isSpendSpike(campaign(3, { spendMinor: 1990 }))).toBe(false);
  });
});

describe('isConversionCollapse thresholds', () => {
  it('is true at exactly 0.5x rate and false just above', () => {
    expect(isConversionCollapse(campaign(7, { conversions: 50 }))).toBe(true);
    expect(isConversionCollapse(campaign(7, { conversions: 51 }))).toBe(false);
  });

  it('requires traffic within +/-25% (inclusive)', () => {
    expect(isConversionCollapse(campaign(7, { clicks: 1250, conversions: 60 }))).toBe(true);
    expect(isConversionCollapse(campaign(7, { clicks: 1260, conversions: 60 }))).toBe(false);
    expect(isConversionCollapse(campaign(7, { clicks: 750, conversions: 30 }))).toBe(true);
    expect(isConversionCollapse(campaign(7, { clicks: 740, conversions: 30 }))).toBe(false);
  });
});

describe('isOverBudget thresholds', () => {
  const withOver = (k: number, budget = 1000): Campaign => {
    const c = campaign(0, {}, budget);
    for (let i = 0; i < 7; i++) {
      c.metrics[21 + i]!.spendMinor = i < k ? budget + 1 : budget;
    }
    return c;
  };

  it('needs at least 5 of the last 7 days strictly over budget', () => {
    expect(isOverBudget(withOver(5))).toBe(true);
    expect(isOverBudget(withOver(4))).toBe(false);
  });

  it('does not count spend equal to the budget', () => {
    expect(isOverBudget(withOver(0))).toBe(false);
  });
});
