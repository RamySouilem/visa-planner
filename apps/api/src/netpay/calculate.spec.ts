import { calculateNetPay2026, type NetPayParameters } from './calculate.js';

// The seeded 2026 values (see prisma/seed-data.ts and docs/data-sources.md).
const params2026: NetPayParameters = {
  pensionCeilingCents: 10_140_000,
  healthCeilingCents: 6_975_000,
  pensionRate: 18.6,
  unemploymentRate: 2.6,
  healthGeneralRate: 14.6,
  healthReducedRate: 14.0,
  healthSupplementRate: 2.9,
  careRate: 3.6,
  careChildlessSurcharge: 0.6,
};

const eur = (amount: number) => Math.round(amount * 100);
const calc = (gross: number, overrides: Partial<{ childless: boolean; age: number }> = {}) =>
  calculateNetPay2026({ annualGrossCents: eur(gross), childless: true, age: 30, ...overrides }, params2026);

describe('calculateNetPay2026, tax class I, childless, age 30', () => {
  // Expected values from an independent re-implementation of the same rules (see the M3 PR).
  it.each([
    // gross, contributions, Vorsorgepauschale, taxable income, income tax, soli (cents), monthly net (cents)
    [30_000, 652_500, 6_045, 22_689, 2_248, 0, 176_892],
    [50_700, 1_102_725, 10_217, 39_217, 6_962, 0, 272_590],
    [65_000, 1_413_750, 13_098, 50_636, 10_772, 0, 334_088],
    [90_000, 1_731_713, 15_938, 72_796, 19_438, 0, 443_707],
    [120_000, 1_852_553, 16_999, 101_735, 31_593, 133_791, 571_196],
  ])('%d EUR gross', (gross, contributions, vsp, taxable, tax, soli, monthly) => {
    const r = calc(gross);
    expect(r.contributions.totalCents).toBe(contributions);
    expect(r.tax.vorsorgepauschaleEur).toBe(vsp);
    expect(r.tax.taxableIncomeEur).toBe(taxable);
    expect(r.tax.incomeTaxCents).toBe(tax * 100);
    expect(r.tax.solidaritySurchargeCents).toBe(soli);
    expect(r.monthlyNetCents).toBe(monthly);
  });

  it('caps contributions at the ceilings', () => {
    const atCeiling = calc(101_400).contributions;
    const above = calc(200_000).contributions;
    expect(above.pensionCents).toBe(atCeiling.pensionCents);
    expect(above.healthCents).toBe(calc(69_750).contributions.healthCents);
  });

  it('drops the childless care surcharge for parents and under-23s', () => {
    const childless = calc(65_000).contributions.careCents;
    expect(calc(65_000, { childless: false }).contributions.careCents).toBe(childless - eur(65_000 * 0.006));
    expect(calc(65_000, { age: 22 }).contributions.careCents).toBe(childless - eur(65_000 * 0.006));
  });

  it('adds up: net = gross - contributions - taxes', () => {
    const r = calc(72_345.67);
    expect(r.annualNetCents).toBe(r.annualGrossCents - r.contributions.totalCents - r.tax.totalCents);
  });
});
