import {
  evaluateBlueCard,
  evaluateBlueCardItNoDegree,
  evaluateGermany,
  evaluatePracticalExperience,
  evaluateSkilledWorker,
} from './evaluate.js';
import { seededThresholds2026 } from './seeded-thresholds.testing.js';
import type { EligibilityInput } from './types.js';

const t = seededThresholds2026();
const eur = (amount: number) => Math.round(amount * 100);
const input = (overrides: Partial<EligibilityInput>): EligibilityInput => ({
  annualSalaryCents: eur(60_000),
  qualification: 'degree',
  ...overrides,
});

describe('Blue Card, § 18g Abs. 1 (2026: 50,700 / 45,934.20 EUR)', () => {
  it.each([
    // salary, isco, recent graduate, expected status, agency approval
    [50_700, '2411', false, 'ELIGIBLE', false],
    [50_699.99, '2411', false, 'NOT_ELIGIBLE', false],
    [50_699.99, '2512', false, 'ELIGIBLE', true],
    [45_934.2, '2512', false, 'ELIGIBLE', true],
    [45_934.19, '2512', false, 'NOT_ELIGIBLE', false],
    [46_000, '2411', true, 'ELIGIBLE', true],
    [46_000, '1330', false, 'ELIGIBLE', true],
    [46_000, '2211', false, 'ELIGIBLE', true],
  ] as const)('%d EUR, ISCO %s, recent graduate %s → %s', (salary, isco, recent, status, approval) => {
    const result = evaluateBlueCard(
      input({ annualSalaryCents: eur(salary), isco08Code: isco, degreeWithinLastThreeYears: recent }),
      t,
    );
    expect(result.status).toBe(status);
    expect(result.requiresAgencyApproval).toBe(approval);
  });

  it('needs a degree', () => {
    const result = evaluateBlueCard(input({ qualification: 'vocational', annualSalaryCents: eur(90_000) }), t);
    expect(result.status).toBe('NOT_ELIGIBLE');
    expect(result.reasons[0].code).toBe('DEGREE_REQUIRED');
  });

  it('is UNKNOWN between the thresholds when occupation and degree date are missing', () => {
    expect(evaluateBlueCard(input({ annualSalaryCents: eur(48_000) }), t).status).toBe('UNKNOWN');
  });

  it('cites the threshold rows it used', () => {
    const result = evaluateBlueCard(input({ annualSalaryCents: eur(55_000) }), t);
    expect(result.thresholds).toEqual([
      expect.objectContaining({ code: 'DE_BLUE_CARD_STANDARD', amountCents: eur(50_700), legalBasis: '§ 18g Abs. 1 Satz 1 AufenthG' }),
    ]);
    expect(result.thresholds[0].sourceUrl).toMatch(/^https:\/\/www\.bundesanzeiger\.de\//);
  });
});

describe('Blue Card without a degree, § 18g Abs. 2', () => {
  const base = { qualification: 'none' as const, isco08Code: '2512', itExperienceYearsInLastSeven: 3 };

  it.each([
    [45_934.2, 3, 'LIKELY'],
    [45_934.19, 3, 'NOT_ELIGIBLE'],
    [60_000, 2, 'NOT_ELIGIBLE'],
    [60_000, undefined, 'UNKNOWN'],
  ] as const)('%d EUR with %s years of IT experience → %s', (salary, years, status) => {
    const result = evaluateBlueCardItNoDegree(
      input({ ...base, annualSalaryCents: eur(salary), itExperienceYearsInLastSeven: years }),
      t,
    );
    expect(result.status).toBe(status);
    expect(result.requiresAgencyApproval).toBe(true);
  });

  it('is only for ISCO 133 and 25', () => {
    expect(evaluateBlueCardItNoDegree(input({ ...base, isco08Code: '2411' }), t).status).toBe('NOT_ELIGIBLE');
  });
});

describe('Skilled worker, § 18a / § 18b with the age-45 rule (55% of 101,400 = 55,770 EUR)', () => {
  it.each([
    [44, 30_000, undefined, 'LIKELY'],
    [45, 55_770, undefined, 'LIKELY'],
    [45, 55_769.99, undefined, 'NOT_ELIGIBLE'],
    [50, 40_000, true, 'LIKELY'],
  ] as const)('age %d, %d EUR, pension provision %s → %s', (age, salary, pension, status) => {
    const result = evaluateSkilledWorker(
      input({ age, annualSalaryCents: eur(salary), hasAdequatePensionProvision: pension }),
      t,
    );
    expect(result.status).toBe(status);
  });

  it('uses § 18a for vocational qualifications', () => {
    expect(evaluateSkilledWorker(input({ qualification: 'vocational', age: 30 }), t).legalBasis).toBe('§ 18a AufenthG');
  });

  it('is UNKNOWN without an age', () => {
    expect(evaluateSkilledWorker(input({}), t).status).toBe('UNKNOWN');
  });

  it('needs a qualification', () => {
    expect(evaluateSkilledWorker(input({ qualification: 'none', age: 30 }), t).status).toBe('NOT_ELIGIBLE');
  });
});

describe('Practical experience, § 6 BeschV (2026: 45,630 EUR)', () => {
  const it_job = { qualification: 'none' as const, isco08Code: '2512', experienceYearsInLastFive: 2 };

  it.each([
    [45_630, 2, undefined, 'LIKELY'],
    [45_629.99, 2, undefined, 'NOT_ELIGIBLE'],
    [30_000, 2, true, 'LIKELY'],
    [60_000, 1, undefined, 'NOT_ELIGIBLE'],
    [60_000, undefined, undefined, 'UNKNOWN'],
  ] as const)('IT job, %d EUR, %s years, collective agreement %s → %s', (salary, years, cba, status) => {
    const result = evaluatePracticalExperience(
      input({ ...it_job, annualSalaryCents: eur(salary), experienceYearsInLastFive: years, employerHasCollectiveAgreement: cba }),
      t,
    );
    expect(result.status).toBe(status);
  });

  it('needs a qualification outside IT', () => {
    const result = evaluatePracticalExperience(input({ ...it_job, isco08Code: '2411' }), t);
    expect(result.status).toBe('NOT_ELIGIBLE');
  });
});

describe('evaluateGermany', () => {
  it('returns one result per route', () => {
    const routes = evaluateGermany(input({ age: 30 }), t).map((r) => r.route);
    expect(routes).toEqual(['DE_BLUE_CARD', 'DE_BLUE_CARD_IT_NO_DEGREE', 'DE_SKILLED_WORKER', 'DE_PRACTICAL_EXPERIENCE']);
  });
});
