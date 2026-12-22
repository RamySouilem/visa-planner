import { parseIsoDate, toIsoDate, todayUtc } from './dates.js';

describe('dates', () => {
  it('parses a valid calendar date as UTC midnight', () => {
    expect(parseIsoDate('2026-01-01')?.toISOString()).toBe('2026-01-01T00:00:00.000Z');
  });

  it.each(['2026-02-30', '2026-1-01', '01.01.2026', '', '2026-13-01'])('rejects %s', (value) => {
    expect(parseIsoDate(value)).toBeNull();
  });

  it('formats a date as YYYY-MM-DD', () => {
    expect(toIsoDate(new Date('2026-12-31T00:00:00.000Z'))).toBe('2026-12-31');
  });

  it('truncates now to the UTC day', () => {
    expect(todayUtc(new Date('2026-12-21T23:59:59.000Z')).toISOString()).toBe('2026-12-21T00:00:00.000Z');
  });
});
