import type { Theme } from './theme';
import type { IscoGuess } from './isco';
import type { JobInfo } from './job';

export interface Profile {
  qualification: 'degree' | 'vocational' | 'none';
  degreeWithinLastThreeYears: boolean;
  experienceYearsInLastFive: number;
  itExperienceYearsInLastSeven: number;
  age: number;
  hasChildren: boolean;
  /** Base URL of the Visa Planner API. */
  apiBaseUrl: string;
  theme: Theme;
}

export const DEFAULT_PROFILE: Profile = {
  qualification: 'degree',
  degreeWithinLastThreeYears: false,
  experienceYearsInLastFive: 3,
  itExperienceYearsInLastSeven: 3,
  age: 30,
  hasChildren: false,
  apiBaseUrl: 'http://localhost:3000',
  theme: 'system',
};

export type RouteStatus = 'ELIGIBLE' | 'LIKELY' | 'NOT_ELIGIBLE' | 'UNKNOWN';

export interface RouteResult {
  route: string;
  legalBasis: string;
  status: RouteStatus;
  requiresAgencyApproval: boolean;
  reasons: { code: string; message: string }[];
  thresholds: { code: string; amountCents: number; legalBasis: string; sourceUrl: string }[];
}

export interface SalaryMilestone {
  code: string;
  route: string;
  /** What reaching it gives, e.g. "EU Blue Card without agency approval". */
  label: string;
  amountCents: number;
  met: boolean;
  gapCents: number;
  legalBasis: string;
  sourceUrl: string;
}

export interface EligibilityResponse {
  evaluatedOn: string;
  routes: RouteResult[];
  /** Thresholds that apply to the profile, ascending; older APIs leave it out. */
  salary?: { annualSalaryCents: number; milestones: SalaryMilestone[]; next: SalaryMilestone | null };
  disclaimer: string;
}

export interface NetPayResponse {
  monthlyNetCents: number;
  annualNetCents: number;
  annualGrossCents?: number;
  contributions?: { pensionCents: number; unemploymentCents: number; healthCents: number; careCents: number; totalCents: number };
  tax?: { incomeTaxCents: number; solidaritySurchargeCents: number; totalCents: number };
  /** Which year's income tax rules the API applied. */
  taxRulesYear?: number;
  /** True when the figure is an estimate on an earlier year's rules; show provisionalNote with it. */
  provisional?: boolean;
  provisionalNote?: string | null;
  assumptions: string[];
  sources: { code: string; value: string; legalBasis: string; sourceUrl: string }[];
}

export interface RentResponse {
  matched: boolean;
  region: { slug: string; nameEn: string };
  eurPerM2: string;
  /** ASKING: advertised rents for new lettings. EXISTING: census of current tenancies. Absent in old cached answers. */
  measure?: 'ASKING' | 'EXISTING';
  estimates: { rooms: number; sizeM2: number; monthlyColdRentEur: string }[];
  referenceDate: string;
  note: string | null;
  source: { url: string; title: string };
  assumptions: string[];
}

/** GET /v1/pay/typical: what a job like this usually pays where it is. */
export interface TypicalPayResponse {
  region: { slug: string; nameEn: string; kind: string };
  occupation: { kldb: string; label: string } | null;
  method: 'REGION_OCCUPATION' | 'NATIONAL_OCCUPATION' | 'SCALED_OCCUPATION' | 'REGION_ALL';
  /** True when the figure is the API's own calculation from official figures. */
  estimate: boolean;
  monthlyMedianEur: string;
  annualEur: number;
  /** One sentence on what the figure covers. */
  basis: string;
  referenceDate: string;
  validFrom: string;
  source: { url: string; title: string };
  assumptions: string[];
}

export type SalarySource = 'ad' | 'description' | 'user';

export interface CheckRequest {
  type: 'visa-planner/check';
  job: JobInfo;
  /** Annual salary typed by the user, when the ad has none or to correct the ad's figure. */
  salaryOverrideEur?: number;
  /**
   * Job category picked by the user when the title was misread: an ISCO-08 code from
   * ISCO_OPTIONS, or null for "none of these". Left out, the category is guessed from the title.
   */
  iscoOverride?: string | null;
}

export interface CheckResult {
  ok: true;
  /** The profile the check used, shown so the user can spot stale settings. */
  profile: Profile;
  /** The occupation sent to the API (after any correction by the user). */
  isco: IscoGuess | null;
  /** Whether isco was guessed from the title or picked by the user. */
  iscoSource: 'title' | 'user';
  salaryUsedEur: number | null;
  /**
   * Where salaryUsedEur came from: the ad's salary field, the ad's description, or the user.
   * Null when there is no salary.
   */
  salarySource: SalarySource | null;
  /** The ad's own range, kept when the user overrides it, so the panel can offer it back. */
  adSalary: { annualMinEur: number; annualMaxEur: number } | null;
  eligibility: EligibilityResponse | null;
  netPay: NetPayResponse | null;
  rent: RentResponse | null;
  /** Typical pay for the ad, fetched only when it lists no salary. Never used for the check itself. */
  salarySuggestion?: TypicalPayResponse | null;
}

export interface CheckError {
  ok: false;
  error: string;
}

export type CheckResponse = CheckResult | CheckError;
