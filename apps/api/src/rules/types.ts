/** Inputs the rules engine needs. Money is annual gross salary in euro cents. */
export interface EligibilityInput {
  annualSalaryCents: number;
  /** ISCO-08 code of the job, e.g. "2512" (software developers). Unknown if omitted. */
  isco08Code?: string;
  /** Highest qualification that is (or can be) recognised in Germany. */
  qualification: 'degree' | 'vocational' | 'none';
  /** The degree was obtained no more than three years before applying. */
  degreeWithinLastThreeYears?: boolean;
  /** Years of professional experience in the job's field during the last five years. */
  experienceYearsInLastFive?: number;
  /** Years of professional experience in ISCO groups 133 or 25 during the last seven years. */
  itExperienceYearsInLastSeven?: number;
  age?: number;
  /** Can prove adequate retirement provision (waives the age-45 salary rule). */
  hasAdequatePensionProvision?: boolean;
  /** The employer is bound by a collective agreement and pays under it. */
  employerHasCollectiveAgreement?: boolean;
}

/** One sourced threshold, as read from the database for the evaluation date. */
export interface SourcedThreshold {
  code: string;
  amountCents: number;
  validFrom: string;
  legalBasis: string;
  source: { key: string; url: string };
}

export type ThresholdCode =
  | 'DE_PENSION_CEILING'
  | 'DE_BLUE_CARD_STANDARD'
  | 'DE_BLUE_CARD_REDUCED'
  | 'DE_BESCHV_6_EXPERIENCE';

export type ThresholdSet = Record<ThresholdCode, SourcedThreshold>;

export type RouteCode =
  | 'DE_BLUE_CARD'
  | 'DE_BLUE_CARD_IT_NO_DEGREE'
  | 'DE_SKILLED_WORKER'
  | 'DE_PRACTICAL_EXPERIENCE';

/**
 * ELIGIBLE: every condition we can check is met.
 * LIKELY: the checkable conditions are met, but an authority still assesses something we cannot
 *   (for example comparable pay or skills at degree level).
 * NOT_ELIGIBLE: a condition is not met.
 * UNKNOWN: an input needed to decide is missing.
 */
export type RouteStatus = 'ELIGIBLE' | 'LIKELY' | 'NOT_ELIGIBLE' | 'UNKNOWN';

export interface Reason {
  code: string;
  message: string;
}

export interface UsedThreshold {
  code: string;
  amountCents: number;
  legalBasis: string;
  sourceUrl: string;
}

export interface RouteResult {
  route: RouteCode;
  legalBasis: string;
  status: RouteStatus;
  /** Approval by the Federal Employment Agency (Bundesagentur für Arbeit) is needed. */
  requiresAgencyApproval: boolean;
  reasons: Reason[];
  thresholds: UsedThreshold[];
}
