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

export interface EligibilityResponse {
  evaluatedOn: string;
  routes: RouteResult[];
  disclaimer: string;
}

export interface NetPayResponse {
  monthlyNetCents: number;
  annualNetCents: number;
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
  estimates: { rooms: number; sizeM2: number; monthlyColdRentEur: string }[];
  referenceDate: string;
  note: string | null;
  source: { url: string; title: string };
  assumptions: string[];
}

export interface CheckRequest {
  type: 'visa-planner/check';
  job: JobInfo;
  /** Annual salary typed by the user when the ad has none. */
  salaryOverrideEur?: number;
}

export interface CheckResult {
  ok: true;
  /** The profile the check used, shown so the user can spot stale settings. */
  profile: Profile;
  isco: IscoGuess | null;
  salaryUsedEur: number | null;
  eligibility: EligibilityResponse | null;
  netPay: NetPayResponse | null;
  rent: RentResponse | null;
}

export interface CheckError {
  ok: false;
  error: string;
}

export type CheckResponse = CheckResult | CheckError;
