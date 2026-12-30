const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

/** Add `days` (may be negative) to a 'YYYY-MM-DD' date, using UTC arithmetic only. */
export function addDays(isoDate: string, days: number): string {
  if (!ISO_DATE.test(isoDate)) {
    throw new RangeError(`Invalid date, expected YYYY-MM-DD: ${isoDate}`);
  }
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  const ms = Date.UTC(y, m - 1, d);
  const out = new Date(ms + days * MS_PER_DAY).toISOString().slice(0, 10);
  if (days === 0 && out !== isoDate) {
    throw new RangeError(`Not a real calendar date: ${isoDate}`);
  }
  return out;
}
