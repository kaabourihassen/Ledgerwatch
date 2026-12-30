import type { Campaign, DailyMetric } from '../seed/types.js';

const PURCHASE = 'offsite_conversion.fb_pixel_purchase';

/** Integer minor units (cents) to a major-unit string with exactly 2 dp. No floats. */
export function formatMinor(minor: number): string {
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

export interface InsightsRow {
  campaign_id: string;
  date_start: string;
  date_stop: string;
  spend: string;
  clicks: string;
  actions: { action_type: string; value: string }[];
  action_values: { action_type: string; value: string }[];
}

export function serializeInsightsRow(campaignId: string, m: DailyMetric): InsightsRow {
  return {
    campaign_id: campaignId,
    date_start: m.date,
    date_stop: m.date,
    spend: formatMinor(m.spendMinor),
    clicks: String(m.clicks),
    actions: [{ action_type: PURCHASE, value: String(m.conversions) }],
    action_values: [{ action_type: PURCHASE, value: formatMinor(m.conversionValueMinor) }],
  };
}

export const CAMPAIGN_FIELDS = ['id', 'name', 'status', 'daily_budget', 'effective_status'] as const;

export function serializeCampaign(
  c: Campaign,
  fields: readonly string[] | undefined,
  withInsights: boolean,
): Record<string, unknown> {
  const all: Record<string, unknown> = {
    id: c.id,
    name: c.name,
    status: c.status,
    daily_budget: String(c.dailyBudgetMinor),
    effective_status: c.status,
  };
  const out: Record<string, unknown> = {};
  for (const key of CAMPAIGN_FIELDS) {
    if (key === 'id' || !fields || fields.includes(key)) out[key] = all[key];
  }
  if (withInsights) {
    out.insights = { data: c.metrics.map((m) => serializeInsightsRow(c.id, m)) };
  }
  return out;
}
