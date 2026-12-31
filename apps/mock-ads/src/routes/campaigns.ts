import { Router } from 'express';
import { z } from 'zod';
import { MetaError } from '../meta/errors.js';
import { serializeCampaign } from '../meta/serialize.js';
import type { SeedState } from '../seed/types.js';

const QuerySchema = z.object({ fields: z.string().optional() });

const cursor = (id: string): string => Buffer.from(id, 'utf8').toString('base64url');

export function campaignsRouter(state: SeedState): Router {
  const router = Router();

  router.get('/v19.0/:actId/campaigns', (req, res) => {
    const parsed = QuerySchema.safeParse(req.query);
    if (!parsed.success) throw new MetaError('Invalid parameter: fields', 400);

    const actId = req.params.actId;
    const account = actId.startsWith('act_')
      ? state.accounts.find((a) => a.id === actId.slice(4))
      : undefined;
    if (!account) throw new MetaError(`Unsupported get request. Object with ID '${actId}' does not exist.`, 404);

    const fields = parsed.data.fields
      ?.split(',')
      .map((f) => f.trim())
      .filter((f) => f.length > 0);
    const withInsights = fields?.includes('insights') ?? false;

    const sorted = [...account.campaigns].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const data = sorted.map((c) => serializeCampaign(c, fields, withInsights));
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    res.json({
      data,
      paging: { cursors: { before: first ? cursor(first.id) : '', after: last ? cursor(last.id) : '' } },
    });
  });

  return router;
}
