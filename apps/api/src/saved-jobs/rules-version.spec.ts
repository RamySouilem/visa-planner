import { rulesVersion } from './rules-version.js';

const row = (code: string, value: string, validFrom = '2026-01-01') => ({ code, value, validFrom: new Date(validFrom) });

describe('rulesVersion', () => {
  const rows = [row('DE_BLUE_CARD_STANDARD', '50700.00'), row('DE_PENSION', '18.600')];

  it('does not depend on row order', () => {
    expect(rulesVersion(2026, rows)).toBe(rulesVersion(2026, [...rows].reverse()));
  });

  it('changes when an amount, a valid-from date or the tax year changes', () => {
    const base = rulesVersion(2026, rows);
    expect(rulesVersion(2026, [row('DE_BLUE_CARD_STANDARD', '53100.00'), rows[1]!])).not.toBe(base);
    expect(rulesVersion(2026, [row('DE_BLUE_CARD_STANDARD', '50700.00', '2026-07-01'), rows[1]!])).not.toBe(base);
    expect(rulesVersion(2027, rows)).not.toBe(base);
  });

  it('is a SHA-256 hex digest', () => {
    expect(rulesVersion(2026, rows)).toMatch(/^[0-9a-f]{64}$/);
  });
});
