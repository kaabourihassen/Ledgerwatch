import { Router } from 'express';
import { z } from 'zod';
import { MetaError } from '../meta/errors.js';
import { serializeInsightsRow } from '../meta/serialize.js';
import { addDays } from '../seed/dates.js';
import type { SeedState } from '../seed/types.js';

const isRealDate = (value: string): boolean => {
  try {
    addDays(value, 0);
    return true;
  } catch {
    return false;
  }
};

const DateString = z.string().refine(isRealDate, 'invalid date');
const TimeRange = z.object({ since: DateString, until: DateString });
const QuerySchema = z.object({
  time_increment: z.literal('1').optional(),
  time_range: z.string().optional(),
});

export function insightsRouter(state: SeedState): Router {
  const router = Router();

  router.get('/v19.0/:campaignId/insights', (req, res) => {
    const parsed = QuerySchema.safeParse(req.query);
    if (!parsed.success) throw new MetaError('Invalid parameter', 400);

    let range: { since: string; until: string } | undefined;
    if (parsed.data.time_range !== undefined) {
      let json: unknown;
      try {
        json = JSON.parse(parsed.data.time_range);
      } catch {
        throw new MetaError('Invalid parameter: time_range must be valid JSON', 400);
      }
      const r = TimeRange.safeParse(json);
      if (!r.success) throw new MetaError('Invalid parameter: time_range', 400);
      if (r.data.since > r.data.until) {
        throw new MetaError('Invalid parameter: time_range since must not be after until', 400);
      }
      range = r.data;
    }

    const campaign = state.accounts
      .flatMap((a) => a.campaigns)
      .find((c) => c.id === req.params.campaignId);
    if (!campaign) {
      throw new MetaError(
        `Unsupported get request. Object with ID '${req.params.campaignId}' does not exist.`,
        404,
      );
    }

    const rows = campaign.metrics
      .filter((m) => !range || (m.date >= range.since && m.date <= range.until))
      .map((m) => serializeInsightsRow(campaign.id, m));
    res.json({ data: rows });
  });

  return router;
}
