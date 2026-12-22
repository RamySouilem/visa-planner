import { incomeTax2026, solidaritySurchargeCents } from './tax-2026.js';

describe('incomeTax2026 (§ 32a Abs. 1 EStG)', () => {
  it.each([
    [0, 0],
    [12_348, 0],
    [12_349, 0],
    [17_799, 1_034],
    [17_800, 1_035],
    [69_878, 18_213],
    [69_879, 18_213],
    [277_825, 105_550],
    [277_826, 105_551],
  ])('taxable income %d EUR → %d EUR', (income, tax) => {
    expect(incomeTax2026(income)).toBe(tax);
  });

  it('is continuous enough at zone edges (no jump above 100 EUR)', () => {
    for (const edge of [12_348, 17_799, 69_878, 277_825]) {
      expect(Math.abs(incomeTax2026(edge + 1) - incomeTax2026(edge))).toBeLessThan(100);
    }
  });

  it('never decreases as income rises', () => {
    let previous = 0;
    for (let income = 0; income <= 300_000; income += 250) {
      const tax = incomeTax2026(income);
      expect(tax).toBeGreaterThanOrEqual(previous);
      previous = tax;
    }
  });
});

describe('solidaritySurchargeCents (§§ 3, 4 SolZG)', () => {
  it.each([
    [20_350, 0],
    [20_351, 11],
    [25_000, 55_335],
    [40_000, 220_000],
  ])('income tax %d EUR → %d cents', (tax, soli) => {
    expect(solidaritySurchargeCents(tax)).toBe(soli);
  });
});
