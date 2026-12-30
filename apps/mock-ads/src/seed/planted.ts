import type { Campaign, DailyMetric } from './types.js';

/** Ids of the campaigns carrying the planted problems (they exist in the seed). */
export const PLANTED = {
  spendSpike: '120210000000003',
  conversionCollapse: '120210000000006',
  overBudget: '120210000000010',
} as const;

const sum = (rows: DailyMetric[], pick: (r: DailyMetric) => number): number =>
  rows.reduce((acc, r) => acc + pick(r), 0);
const mean = (rows: DailyMetric[], pick: (r: DailyMetric) => number): number =>
  rows.length === 0 ? 0 : sum(rows, pick) / rows.length;

/** Mean spend of the last 3 days >= 2x the mean spend of days 1-25. */
export function isSpendSpike(c: Campaign): boolean {
  const m = c.metrics;
  const base = mean(m.slice(0, 25), (r) => r.spendMinor);
  return base > 0 && mean(m.slice(-3), (r) => r.spendMinor) >= 2 * base;
}

/**
 * Conversion rate over the last 7 days <= 50% of the rate over days 1-21,
 * while mean daily clicks over the last 7 days stay within +/-25% of days 1-21.
 */
export function isConversionCollapse(c: Campaign): boolean {
  const early = c.metrics.slice(0, 21);
  const late = c.metrics.slice(-7);
  const earlyClicks = sum(early, (r) => r.clicks);
  const lateClicks = sum(late, (r) => r.clicks);
  if (earlyClicks === 0 || lateClicks === 0) return false;
  const earlyRate = sum(early, (r) => r.conversions) / earlyClicks;
  const lateRate = sum(late, (r) => r.conversions) / lateClicks;
  const earlyMeanClicks = mean(early, (r) => r.clicks);
  const lateMeanClicks = mean(late, (r) => r.clicks);
  const trafficStable =
    lateMeanClicks >= 0.75 * earlyMeanClicks && lateMeanClicks <= 1.25 * earlyMeanClicks;
  return lateRate <= 0.5 * earlyRate && trafficStable;
}

/** Spend exceeds dailyBudgetMinor on at least 5 of the last 7 days. */
export function isOverBudget(c: Campaign): boolean {
  return c.metrics.slice(-7).filter((r) => r.spendMinor > c.dailyBudgetMinor).length >= 5;
}
