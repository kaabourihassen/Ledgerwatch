import { addDays } from './dates.js';
import { PLANTED } from './planted.js';
import { mulberry32 } from './prng.js';
import type { Campaign, DailyMetric, SeedState } from './types.js';

export { PLANTED, isConversionCollapse, isOverBudget, isSpendSpike } from './planted.js';
export type { Account, Campaign, DailyMetric, SeedState } from './types.js';

/** Fixed PRNG seed (ADR-010). Never derived from the clock. */
export const SEED = 0x1ed6e7a1;
export const DEFAULT_ANCHOR_DATE = '2026-01-31';
export const DAYS = 28;
export const CAMPAIGN_COUNT = 12;

const NAMES = [
  'Brand Search',
  'Retargeting Core',
  'Summer Sale Prospecting',
  'Lookalike Buyers',
  'Video Views Awareness',
  'New Customer Acquisition',
  'Catalog Dynamic Ads',
  'Email Signup Leads',
  'Holiday Gift Guide',
  'App Install Boost',
  'Local Store Traffic',
  'Loyalty Upsell',
];
const PAUSED_INDEXES = new Set([1, 7, 11]);

const campaignId = (index: number): string => `1202100000${String(index + 1).padStart(5, '0')}`;

export function generateSeed(
  options: { anchorDate: string } = { anchorDate: DEFAULT_ANCHOR_DATE },
): SeedState {
  const { anchorDate } = options;
  const rng = mulberry32(SEED);
  const campaigns: Campaign[] = [];

  for (let i = 0; i < CAMPAIGN_COUNT; i++) {
    const id = campaignId(i);
    const dailyBudgetMinor = (20 + Math.floor(rng() * 181)) * 500;
    const baseClicks = 200 + Math.floor(rng() * 400);
    const baseRate = 0.03 + 0.03 * rng();
    const baseValueMinor = 2000 + Math.floor(rng() * 8000);

    const metrics: DailyMetric[] = [];
    for (let d = 0; d < DAYS; d++) {
      // Four draws per day, always, so the stream does not depend on planted status.
      const spendR = rng();
      const clicksR = rng();
      const rateR = rng();
      const valueR = rng();

      const last7 = d >= DAYS - 7;
      const last3 = d >= DAYS - 3;
      let spendMinor = Math.round(dailyBudgetMinor * (0.7 + 0.2 * spendR));
      if (id === PLANTED.spendSpike && last3) spendMinor *= 3;
      if (id === PLANTED.overBudget && last7) {
        spendMinor = Math.round(dailyBudgetMinor * (1.1 + 0.2 * spendR));
      }

      const clicks = Math.round(baseClicks * (0.9 + 0.2 * clicksR));
      let rate = baseRate * (0.9 + 0.2 * rateR);
      if (id === PLANTED.conversionCollapse && last7) rate *= 0.3;
      const conversions = Math.min(clicks, Math.round(clicks * rate));
      const conversionValueMinor = conversions * Math.round(baseValueMinor * (0.9 + 0.2 * valueR));

      metrics.push({
        date: addDays(anchorDate, d - (DAYS - 1)),
        spendMinor,
        clicks,
        conversions,
        conversionValueMinor,
      });
    }

    campaigns.push({
      id,
      name: NAMES[i] as string,
      status: PAUSED_INDEXES.has(i) ? 'PAUSED' : 'ACTIVE',
      dailyBudgetMinor,
      metrics,
    });
  }

  return { accounts: [{ id: 'demo', campaigns }] };
}
