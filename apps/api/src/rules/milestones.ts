import { AGE_RULE_MIN_AGE, AGE_RULE_SHARE_OF_CEILING } from './evaluate.js';
import { BLUE_CARD_IT_GROUPS, BLUE_CARD_SHORTAGE_GROUPS, ICT_GROUPS, inGroups } from './occupations.js';
import type { EligibilityInput, RouteCode, SourcedThreshold, ThresholdSet } from './types.js';

/** One salary level that opens (or keeps open) a route for this person. */
export interface SalaryMilestone {
  code: 'DE_BLUE_CARD_STANDARD' | 'DE_BLUE_CARD_REDUCED' | 'DE_BESCHV_6_EXPERIENCE' | 'DE_AGE_45_MINIMUM';
  route: RouteCode;
  /** What reaching it gives, e.g. "EU Blue Card without agency approval". */
  label: string;
  amountCents: number;
  met: boolean;
  /** How far the salary is below the amount; 0 when met. */
  gapCents: number;
  legalBasis: string;
  sourceUrl: string;
}

export interface SalaryPosition {
  annualSalaryCents: number;
  /** Ascending by amount. */
  milestones: SalaryMilestone[];
  /** The lowest milestone not yet met, or null when every one is met. */
  next: SalaryMilestone | null;
}

/**
 * The salary thresholds that matter for this person, and how far the salary is from each.
 * A threshold is listed only when its route is not already closed by something salary cannot
 * change (no degree for the Blue Card, too little experience, and so on), so "the next
 * threshold" is always one a raise alone would reach. Pure: no I/O, no clock.
 */
export function salaryPosition(input: EligibilityInput, t: ThresholdSet): SalaryPosition {
  const salary = input.annualSalaryCents;
  const list: SalaryMilestone[] = [];
  const add = (
    code: SalaryMilestone['code'],
    route: RouteCode,
    label: string,
    source: SourcedThreshold,
    amountCents = source.amountCents,
    legalBasis = source.legalBasis,
  ) =>
    list.push({
      code,
      route,
      label,
      amountCents,
      met: salary >= amountCents,
      gapCents: Math.max(0, amountCents - salary),
      legalBasis,
      sourceUrl: source.source.url,
    });

  const isco = input.isco08Code;
  const degree = input.qualification === 'degree';

  if (degree) {
    const shortage = isco !== undefined && inGroups(isco, BLUE_CARD_SHORTAGE_GROUPS);
    if (shortage || input.degreeWithinLastThreeYears === true) {
      add('DE_BLUE_CARD_REDUCED', 'DE_BLUE_CARD', 'EU Blue Card, with agency approval', t.DE_BLUE_CARD_REDUCED);
      add('DE_BLUE_CARD_STANDARD', 'DE_BLUE_CARD', 'EU Blue Card without agency approval', t.DE_BLUE_CARD_STANDARD);
    } else {
      add('DE_BLUE_CARD_STANDARD', 'DE_BLUE_CARD', 'EU Blue Card', t.DE_BLUE_CARD_STANDARD);
    }
  } else if (isco !== undefined && inGroups(isco, BLUE_CARD_IT_GROUPS)) {
    const years = input.itExperienceYearsInLastSeven;
    if (years === undefined || years >= 3) {
      add('DE_BLUE_CARD_REDUCED', 'DE_BLUE_CARD_IT_NO_DEGREE', 'EU Blue Card for IT without a degree', t.DE_BLUE_CARD_REDUCED);
    }
  }

  const ict = isco !== undefined && inGroups(isco, ICT_GROUPS);
  const experienceOk = input.experienceYearsInLastFive === undefined || input.experienceYearsInLastFive >= 2;
  if (input.employerHasCollectiveAgreement !== true && experienceOk && (ict || input.qualification !== 'none')) {
    add('DE_BESCHV_6_EXPERIENCE', 'DE_PRACTICAL_EXPERIENCE', 'Practical experience route', t.DE_BESCHV_6_EXPERIENCE);
  }

  if (
    input.qualification !== 'none' &&
    input.age !== undefined &&
    input.age >= AGE_RULE_MIN_AGE &&
    input.hasAdequatePensionProvision !== true
  ) {
    const ceiling = t.DE_PENSION_CEILING;
    add(
      'DE_AGE_45_MINIMUM',
      'DE_SKILLED_WORKER',
      'Skilled worker permit from age 45',
      ceiling,
      Math.round(ceiling.amountCents * AGE_RULE_SHARE_OF_CEILING),
      `§ 18 Abs. 2 Nr. 5 AufenthG (55% of the pension contribution ceiling, ${ceiling.legalBasis})`,
    );
  }

  list.sort((a, b) => a.amountCents - b.amountCents);
  return { annualSalaryCents: salary, milestones: list, next: list.find((m) => !m.met) ?? null };
}
