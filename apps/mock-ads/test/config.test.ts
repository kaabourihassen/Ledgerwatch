import { describe, expect, it } from 'vitest';
import { parseConfig } from '../src/config.js';
import { formatMinor, serializeInsightsRow } from '../src/meta/serialize.js';
import { generateSeed } from '../src/seed/seed.js';

describe('parseConfig', () => {
  it('applies defaults', () => {
    expect(parseConfig({})).toEqual({ port: 4010, host: '0.0.0.0', anchorDate: '2026-01-31' });
  });

  it('treats empty values as unset', () => {
    expect(parseConfig({ PORT: '', HOST: '', MOCK_ADS_ANCHOR_DATE: '' }).port).toBe(4010);
  });

  it('reads provided values', () => {
    expect(
      parseConfig({ PORT: '5000', HOST: '127.0.0.1', MOCK_ADS_ANCHOR_DATE: '2026-02-28' }),
    ).toEqual({ port: 5000, host: '127.0.0.1', anchorDate: '2026-02-28' });
  });

  it.each(['2026-02-30', 'yesterday', '2026-1-1'])('rejects anchor date %s naming it', (v) => {
    expect(() => parseConfig({ MOCK_ADS_ANCHOR_DATE: v })).toThrow(/MOCK_ADS_ANCHOR_DATE/);
  });

  it('rejects an invalid PORT naming it', () => {
    expect(() => parseConfig({ PORT: 'abc' })).toThrow(/PORT/);
  });
});

describe('serialisation', () => {
  it('formats cents exactly', () => {
    expect(formatMinor(0)).toBe('0.00');
    expect(formatMinor(5)).toBe('0.05');
    expect(formatMinor(12345)).toBe('123.45');
    expect(formatMinor(100)).toBe('1.00');
  });

  it('derives CPA and ROAS matching the seed integers', () => {
    const c = generateSeed({ anchorDate: '2026-01-31' }).accounts[0]!.campaigns[0]!;
    for (const m of c.metrics) {
      const row = serializeInsightsRow(c.id, m);
      const spendCents = Math.round(Number(row.spend) * 100);
      const valueCents = Math.round(Number(row.action_values[0]!.value) * 100);
      expect(spendCents).toBe(m.spendMinor);
      expect(valueCents).toBe(m.conversionValueMinor);
      expect(Number(row.actions[0]!.value)).toBe(m.conversions);
      if (m.conversions > 0) {
        expect(spendCents / Number(row.actions[0]!.value)).toBe(m.spendMinor / m.conversions);
      }
      if (m.spendMinor > 0) expect(valueCents / spendCents).toBe(m.conversionValueMinor / m.spendMinor);
    }
  });
});
