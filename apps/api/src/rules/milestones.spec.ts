import { salaryPosition } from './milestones.js';
import { seededThresholds2026 } from './seeded-thresholds.testing.js';
import type { EligibilityInput } from './types.js';

const t = seededThresholds2026();
const eur = (amount: number) => Math.round(amount * 100);
const input = (overrides: Partial<EligibilityInput>): EligibilityInput => ({
  annualSalaryCents: eur(48_300),
  qualification: 'degree',
  experienceYearsInLastFive: 3,
  age: 30,
  ...overrides,
});
const codes = (i: EligibilityInput) => salaryPosition(i, t).milestones.map((m) => m.code);

describe('salaryPosition (2026 thresholds)', () => {
  it('puts the standard Blue Card next for a degree holder outside shortage occupations', () => {
    const position = salaryPosition(input({ isco08Code: '2411' }), t);
    expect(position.milestones.map((m) => [m.code, m.met])).toEqual([
      ['DE_BESCHV_6_EXPERIENCE', true],
      ['DE_BLUE_CARD_STANDARD', false],
    ]);
    expect(position.next).toMatchObject({ code: 'DE_BLUE_CARD_STANDARD', amountCents: eur(50_700), gapCents: eur(2_400) });
    expect(position.next?.sourceUrl).toMatch(/^https:\/\//);
  });

  it('lists the reduced threshold for shortage occupations, and the standard one above it', () => {
    const position = salaryPosition(input({ isco08Code: '2512', annualSalaryCents: eur(45_000) }), t);
    expect(position.milestones.map((m) => m.code)).toEqual([
      'DE_BESCHV_6_EXPERIENCE',
      'DE_BLUE_CARD_REDUCED',
      'DE_BLUE_CARD_STANDARD',
    ]);
    expect(position.next).toMatchObject({ code: 'DE_BESCHV_6_EXPERIENCE', gapCents: eur(630) });
  });

  it('lists the reduced threshold for recent graduates', () => {
    expect(codes(input({ degreeWithinLastThreeYears: true }))).toContain('DE_BLUE_CARD_REDUCED');
  });

  it('has no next milestone when every threshold is met, and a zero gap on each', () => {
    const position = salaryPosition(input({ annualSalaryCents: eur(90_000), isco08Code: '2512' }), t);
    expect(position.next).toBeNull();
    expect(position.milestones.every((m) => m.met && m.gapCents === 0)).toBe(true);
  });

  it('counts a salary exactly at the threshold as met', () => {
    expect(salaryPosition(input({ annualSalaryCents: eur(50_700) }), t).next).toBeNull();
  });

  it('skips the Blue Card without a degree outside IT', () => {
    expect(codes(input({ qualification: 'vocational', isco08Code: '2411' }))).toEqual(['DE_BESCHV_6_EXPERIENCE']);
  });

  it('offers the IT Blue Card without a degree only with three years of IT experience', () => {
    const it = input({ qualification: 'none', isco08Code: '2512' });
    expect(codes({ ...it, itExperienceYearsInLastSeven: 3 })).toEqual(['DE_BESCHV_6_EXPERIENCE', 'DE_BLUE_CARD_REDUCED']);
    expect(codes({ ...it, itExperienceYearsInLastSeven: 2 })).toEqual(['DE_BESCHV_6_EXPERIENCE']);
  });

  it('drops the practical experience threshold when experience or the qualification rules it out', () => {
    expect(codes(input({ experienceYearsInLastFive: 1 }))).not.toContain('DE_BESCHV_6_EXPERIENCE');
    expect(codes(input({ qualification: 'none', isco08Code: '2411' }))).toEqual([]);
    expect(codes(input({ employerHasCollectiveAgreement: true }))).not.toContain('DE_BESCHV_6_EXPERIENCE');
  });

  it('adds the age-45 minimum at 55% of the pension ceiling', () => {
    const position = salaryPosition(input({ age: 45 }), t);
    const minimum = position.milestones.find((m) => m.code === 'DE_AGE_45_MINIMUM');
    expect(minimum).toMatchObject({ amountCents: Math.round(t.DE_PENSION_CEILING.amountCents * 0.55), route: 'DE_SKILLED_WORKER' });
    expect(codes(input({ age: 45, hasAdequatePensionProvision: true }))).not.toContain('DE_AGE_45_MINIMUM');
  });
});
