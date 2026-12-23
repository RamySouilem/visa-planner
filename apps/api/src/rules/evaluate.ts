import { BLUE_CARD_IT_GROUPS, BLUE_CARD_SHORTAGE_GROUPS, ICT_GROUPS, inGroups } from './occupations.js';
import type {
  EligibilityInput,
  Reason,
  RouteResult,
  SourcedThreshold,
  ThresholdSet,
  UsedThreshold,
} from './types.js';

/**
 * Percentages written into the law (not euro amounts, which come from the database):
 * § 18 Abs. 2 Nr. 5 AufenthG requires at least 55% of the pension contribution ceiling for a
 * first § 18a/§ 18b permit from age 45, unless adequate retirement provision is proven.
 * Source: https://www.gesetze-im-internet.de/aufenthg_2004/__18.html
 */
export const AGE_RULE_MIN_AGE = 45;
export const AGE_RULE_SHARE_OF_CEILING = 0.55;

const used = (t: SourcedThreshold): UsedThreshold => ({
  code: t.code,
  amountCents: t.amountCents,
  legalBasis: t.legalBasis,
  sourceUrl: t.source.url,
});

// "€50,700", or "€45,934.20" when there are cents.
const euros = (cents: number) =>
  `€${(cents / 100).toLocaleString('en-GB', { minimumFractionDigits: cents % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;

const salaryReason = (salary: number, t: SourcedThreshold, label: string): Reason =>
  salary >= t.amountCents
    ? { code: 'SALARY_MEETS_THRESHOLD', message: `Salary meets the ${label} of ${euros(t.amountCents)}` }
    : {
        code: 'SALARY_BELOW_THRESHOLD',
        message: `Salary is ${euros(t.amountCents - salary)} below the ${label} of ${euros(t.amountCents)}`,
      };

export function evaluateBlueCard(input: EligibilityInput, t: ThresholdSet): RouteResult {
  const base = { route: 'DE_BLUE_CARD' as const, legalBasis: '§ 18g Abs. 1 AufenthG' };
  const standard = t.DE_BLUE_CARD_STANDARD;
  const reduced = t.DE_BLUE_CARD_REDUCED;
  const salary = input.annualSalaryCents;

  if (input.qualification !== 'degree') {
    return {
      ...base,
      status: 'NOT_ELIGIBLE',
      requiresAgencyApproval: false,
      reasons: [{ code: 'DEGREE_REQUIRED', message: 'The Blue Card requires a recognised university degree' }],
      thresholds: [],
    };
  }

  if (salary >= standard.amountCents) {
    return {
      ...base,
      status: 'ELIGIBLE',
      requiresAgencyApproval: false,
      reasons: [salaryReason(salary, standard, 'standard Blue Card threshold')],
      thresholds: [used(standard)],
    };
  }

  const shortage = input.isco08Code !== undefined && inGroups(input.isco08Code, BLUE_CARD_SHORTAGE_GROUPS);
  const recentGraduate = input.degreeWithinLastThreeYears === true;
  const reasons: Reason[] = [salaryReason(salary, standard, 'standard Blue Card threshold')];

  if (shortage) {
    reasons.push({ code: 'SHORTAGE_OCCUPATION', message: 'The job is in a shortage occupation group (§ 18g Abs. 1 Satz 2 Nr. 1)' });
  }
  if (recentGraduate) {
    reasons.push({ code: 'RECENT_GRADUATE', message: 'The degree is no more than three years old (§ 18g Abs. 1 Satz 2 Nr. 2)' });
  }

  if (!shortage && !recentGraduate) {
    const unknown = input.isco08Code === undefined || input.degreeWithinLastThreeYears === undefined;
    reasons.push({
      code: unknown ? 'REDUCED_THRESHOLD_UNKNOWN' : 'REDUCED_THRESHOLD_NOT_APPLICABLE',
      message: unknown
        ? 'Add the occupation code and degree date to check the reduced threshold'
        : 'The reduced threshold applies only to shortage occupations and recent graduates',
    });
    return {
      ...base,
      status: unknown && salary >= reduced.amountCents ? 'UNKNOWN' : 'NOT_ELIGIBLE',
      requiresAgencyApproval: false,
      reasons,
      thresholds: [used(standard), used(reduced)],
    };
  }

  reasons.push(salaryReason(salary, reduced, 'reduced Blue Card threshold'));
  return {
    ...base,
    status: salary >= reduced.amountCents ? 'ELIGIBLE' : 'NOT_ELIGIBLE',
    requiresAgencyApproval: salary >= reduced.amountCents,
    reasons,
    thresholds: [used(standard), used(reduced)],
  };
}

export function evaluateBlueCardItNoDegree(input: EligibilityInput, t: ThresholdSet): RouteResult {
  const base = { route: 'DE_BLUE_CARD_IT_NO_DEGREE' as const, legalBasis: '§ 18g Abs. 2 AufenthG' };
  const reduced = t.DE_BLUE_CARD_REDUCED;
  const reasons: Reason[] = [];

  if (input.qualification === 'degree') {
    return {
      ...base,
      status: 'NOT_ELIGIBLE',
      requiresAgencyApproval: false,
      reasons: [{ code: 'HAS_DEGREE', message: 'With a degree, the regular Blue Card route applies instead' }],
      thresholds: [],
    };
  }
  if (input.isco08Code === undefined) {
    return {
      ...base,
      status: 'UNKNOWN',
      requiresAgencyApproval: true,
      reasons: [{ code: 'OCCUPATION_UNKNOWN', message: 'Add the occupation code to check this route' }],
      thresholds: [used(reduced)],
    };
  }
  if (!inGroups(input.isco08Code, BLUE_CARD_IT_GROUPS)) {
    return {
      ...base,
      status: 'NOT_ELIGIBLE',
      requiresAgencyApproval: false,
      reasons: [{ code: 'NOT_IT_OCCUPATION', message: 'This route is only for ISCO groups 133 and 25 (IT)' }],
      thresholds: [],
    };
  }

  const salaryOk = input.annualSalaryCents >= reduced.amountCents;
  reasons.push(salaryReason(input.annualSalaryCents, reduced, 'reduced Blue Card threshold'));

  const years = input.itExperienceYearsInLastSeven;
  if (years === undefined) {
    reasons.push({ code: 'EXPERIENCE_UNKNOWN', message: 'Add years of IT experience in the last seven years' });
  } else if (years >= 3) {
    reasons.push({ code: 'EXPERIENCE_MET', message: 'At least three years of IT experience in the last seven years' });
  } else {
    reasons.push({ code: 'EXPERIENCE_MISSING', message: 'Needs at least three years of IT experience in the last seven years' });
  }

  const experienceOk = years !== undefined && years >= 3;
  const status = !salaryOk || (years !== undefined && !experienceOk) ? 'NOT_ELIGIBLE' : experienceOk ? 'LIKELY' : 'UNKNOWN';
  if (status === 'LIKELY') {
    reasons.push({ code: 'SKILLS_ASSESSED', message: 'The agency also checks that your skills are comparable to a degree' });
  }
  return { ...base, status, requiresAgencyApproval: true, reasons, thresholds: [used(reduced)] };
}

export function evaluateSkilledWorker(input: EligibilityInput, t: ThresholdSet): RouteResult {
  const isDegree = input.qualification === 'degree';
  const base = {
    route: 'DE_SKILLED_WORKER' as const,
    legalBasis: isDegree ? '§ 18b AufenthG' : '§ 18a AufenthG',
  };

  if (input.qualification === 'none') {
    return {
      ...base,
      legalBasis: '§ 18a / § 18b AufenthG',
      status: 'NOT_ELIGIBLE',
      requiresAgencyApproval: true,
      reasons: [{ code: 'QUALIFICATION_REQUIRED', message: 'Needs a recognised vocational qualification or degree' }],
      thresholds: [],
    };
  }

  const reasons: Reason[] = [
    { code: 'RECOGNITION_NEEDED', message: 'Your qualification must be recognised as equivalent to a German one' },
  ];
  const thresholds: UsedThreshold[] = [];

  if (input.age === undefined) {
    reasons.push({ code: 'AGE_UNKNOWN', message: 'Add your age: from 45 a minimum salary applies to a first permit' });
    return { ...base, status: 'UNKNOWN', requiresAgencyApproval: true, reasons, thresholds };
  }

  if (input.age >= AGE_RULE_MIN_AGE && input.hasAdequatePensionProvision !== true) {
    const ceiling = t.DE_PENSION_CEILING;
    const minimum = Math.round(ceiling.amountCents * AGE_RULE_SHARE_OF_CEILING);
    thresholds.push(used(ceiling));
    if (input.annualSalaryCents < minimum) {
      reasons.push({
        code: 'AGE_RULE_SALARY_BELOW',
        message: `From age 45 a first permit needs at least ${euros(minimum)} (55% of the pension contribution ceiling, § 18 Abs. 2 Nr. 5), or proof of adequate retirement provision`,
      });
      return { ...base, status: 'NOT_ELIGIBLE', requiresAgencyApproval: true, reasons, thresholds };
    }
    reasons.push({ code: 'AGE_RULE_MET', message: `Salary meets the age-45 minimum of ${euros(minimum)}` });
  }

  reasons.push({ code: 'COMPARABLE_PAY_CHECKED', message: 'The agency checks that pay and conditions match German workers' });
  return { ...base, status: 'LIKELY', requiresAgencyApproval: true, reasons, thresholds };
}

export function evaluatePracticalExperience(input: EligibilityInput, t: ThresholdSet): RouteResult {
  const base = { route: 'DE_PRACTICAL_EXPERIENCE' as const, legalBasis: '§ 19c Abs. 2 AufenthG, § 6 BeschV' };
  const threshold = t.DE_BESCHV_6_EXPERIENCE;
  const reasons: Reason[] = [];
  let unknown = false;
  let failed = false;

  const ict = input.isco08Code !== undefined && inGroups(input.isco08Code, ICT_GROUPS);
  if (ict) {
    reasons.push({ code: 'ICT_NO_QUALIFICATION_NEEDED', message: 'IT jobs need no formal qualification on this route (our reading of ISCO 133, 25, 35)' });
  } else if (input.qualification === 'none') {
    if (input.isco08Code === undefined) {
      unknown = true;
      reasons.push({ code: 'OCCUPATION_UNKNOWN', message: 'Add the occupation code: IT jobs need no formal qualification' });
    } else {
      failed = true;
      reasons.push({ code: 'QUALIFICATION_REQUIRED', message: 'Outside IT, needs a state-recognised vocational qualification or degree' });
    }
  }

  const years = input.experienceYearsInLastFive;
  if (years === undefined) {
    unknown = true;
    reasons.push({ code: 'EXPERIENCE_UNKNOWN', message: 'Add years of experience in the last five years' });
  } else if (years >= 2) {
    reasons.push({ code: 'EXPERIENCE_MET', message: 'At least two years of experience in the last five years' });
  } else {
    failed = true;
    reasons.push({ code: 'EXPERIENCE_MISSING', message: 'Needs at least two years of experience in the last five years' });
  }

  const thresholds: UsedThreshold[] = [];
  if (input.employerHasCollectiveAgreement === true) {
    reasons.push({ code: 'COLLECTIVE_AGREEMENT', message: 'No salary minimum: the employer pays under a collective agreement' });
  } else {
    thresholds.push(used(threshold));
    const reason = salaryReason(input.annualSalaryCents, threshold, 'practical-experience threshold');
    reasons.push(reason);
    if (reason.code === 'SALARY_BELOW_THRESHOLD') failed = true;
  }

  const status = failed ? 'NOT_ELIGIBLE' : unknown ? 'UNKNOWN' : 'LIKELY';
  return { ...base, status, requiresAgencyApproval: true, reasons, thresholds };
}

/** Evaluates every German route for one job and person. Pure: no I/O, no clock. */
export function evaluateGermany(input: EligibilityInput, thresholds: ThresholdSet): RouteResult[] {
  return [
    evaluateBlueCard(input, thresholds),
    evaluateBlueCardItNoDegree(input, thresholds),
    evaluateSkilledWorker(input, thresholds),
    evaluatePracticalExperience(input, thresholds),
  ];
}
