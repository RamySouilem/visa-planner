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
}

export const DEFAULT_PROFILE: Profile = {
  qualification: 'degree',
  degreeWithinLastThreeYears: false,
  experienceYearsInLastFive: 3,
  itExperienceYearsInLastSeven: 3,
  age: 30,
  hasChildren: false,
  apiBaseUrl: 'http://localhost:3000',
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

const ORDER: RouteStatus[] = ['ELIGIBLE', 'LIKELY', 'UNKNOWN', 'NOT_ELIGIBLE'];

/** The badge shows the most favourable route. */
export function bestStatus(routes: RouteResult[]): RouteStatus | null {
  if (routes.length === 0) return null;
  return routes.map((r) => r.status).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))[0] ?? null;
}
