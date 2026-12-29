import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/seed/prng.js';
import {
  DEFAULT_ANCHOR_DATE,
  PLANTED,
  SEED,
  generateSeed,
  isConversionCollapse,
  isOverBudget,
  isSpendSpike,
} from '../src/seed/seed.js';

const campaigns = () => generateSeed({ anchorDate: DEFAULT_ANCHOR_DATE }).accounts[0]!.campaigns;

describe('mulberry32', () => {
  it('produces the pinned first 5 values for the fixed seed', () => {
    const rng = mulberry32(SEED);
    const first5 = Array.from({ length: 5 }, () => rng());
    expect(first5).toEqual([
      0.040788223035633564,
      0.7041832890827209,
      0.39664441836066544,
      0.3980214160401374,
      0.053022833773866296,
    ]);
  });
});

describe('generateSeed structure', () => {
  it('has one demo account with 12 unique campaigns and 28 contiguous dates', () => {
    const state = generateSeed({ anchorDate: DEFAULT_ANCHOR_DATE });
    expect(state.accounts).toHaveLength(1);
    expect(state.accounts[0]!.id).toBe('demo');
    const cs = state.accounts[0]!.campaigns;
    expect(cs).toHaveLength(12);
    expect(new Set(cs.map((c) => c.id)).size).toBe(12);
    for (const c of cs) {
      expect(c.id).toMatch(/^\d+$/);
      expect(['ACTIVE', 'PAUSED']).toContain(c.status);
      expect(c.metrics).toHaveLength(28);
      expect(c.metrics[0]!.date).toBe('2026-01-04');
      expect(c.metrics[27]!.date).toBe('2026-01-31');
      c.metrics.forEach((m, i) => {
        if (i > 0) {
          const prev = Date.parse(c.metrics[i - 1]!.date);
          expect(Date.parse(m.date) - prev).toBe(86_400_000);
        }
      });
    }
  });

  it('is deterministic and shares no mutable references between calls', () => {
    const a = generateSeed({ anchorDate: DEFAULT_ANCHOR_DATE });
    const b = generateSeed({ anchorDate: DEFAULT_ANCHOR_DATE });
    expect(a).toEqual(b);
    a.accounts[0]!.campaigns[0]!.metrics[0]!.spendMinor = -1;
    a.accounts[0]!.campaigns.pop();
    expect(b.accounts[0]!.campaigns).toHaveLength(12);
    expect(b.accounts[0]!.campaigns[0]!.metrics[0]!.spendMinor).toBeGreaterThan(0);
  });

  it('shifts only dates when the anchor date changes', () => {
    const a = generateSeed({ anchorDate: DEFAULT_ANCHOR_DATE }).accounts[0]!.campaigns;
    const b = generateSeed({ anchorDate: '2024-03-05' }).accounts[0]!.campaigns;
    expect(b[0]!.metrics[27]!.date).toBe('2024-03-05');
    expect(b[0]!.metrics[0]!.date).toBe('2024-02-07');
    const strip = (cs: typeof a) =>
      cs.map((c) => ({ ...c, metrics: c.metrics.map(({ date: _d, ...rest }) => rest) }));
    expect(strip(b)).toEqual(strip(a));
  });

  it('rejects a malformed anchor date', () => {
    expect(() => generateSeed({ anchorDate: '31/01/2026' })).toThrow(RangeError);
  });
});

describe('planted problems', () => {
  it('has three distinct, existing, ACTIVE planted campaigns', () => {
    const ids = Object.values(PLANTED);
    expect(new Set(ids).size).toBe(3);
    for (const id of ids) {
      const c = campaigns().find((x) => x.id === id);
      expect(c?.status).toBe('ACTIVE');
    }
  });

  it('each planted id satisfies exactly its own predicate; the other 9 satisfy none', () => {
    const expected: Record<string, [boolean, boolean, boolean]> = {
      [PLANTED.spendSpike]: [true, false, false],
      [PLANTED.conversionCollapse]: [false, true, false],
      [PLANTED.overBudget]: [false, false, true],
    };
    for (const c of campaigns()) {
      expect([isSpendSpike(c), isConversionCollapse(c), isOverBudget(c)]).toEqual(
        expected[c.id] ?? [false, false, false],
      );
    }
  });
});

describe('row invariants', () => {
  it('holds on every row', () => {
    for (const c of campaigns()) {
      expect(Number.isInteger(c.dailyBudgetMinor)).toBe(true);
      expect(c.dailyBudgetMinor).toBeGreaterThan(0);
      for (const m of c.metrics) {
        for (const v of [m.spendMinor, m.clicks, m.conversions, m.conversionValueMinor]) {
          expect(Number.isInteger(v)).toBe(true);
          expect(v).toBeGreaterThanOrEqual(0);
        }
        expect(m.conversions).toBeLessThanOrEqual(m.clicks);
        expect(m.spendMinor).toBeGreaterThan(0);
        expect(m.clicks).toBeGreaterThan(0);
      }
    }
  });
});

describe('static scan of src/seed', () => {
  it('contains no clock or Math.random usage', () => {
    const dir = join(__dirname, '..', 'src', 'seed');
    const files = readdirSync(dir).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const text = readFileSync(join(dir, f), 'utf8');
      expect(text, f).not.toMatch(/Date\.now|Math\.random|performance\.now|new\s+Date\(\s*\)/);
    }
  });
});
