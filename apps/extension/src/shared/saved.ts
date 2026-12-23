import type { JobInfo } from './job';
import type { Profile, RouteStatus } from './types';

/** Header the API uses to tell browsers apart without an account. */
export const CLIENT_KEY_HEADER = 'x-client-key';
const CLIENT_KEY = 'clientKey';

export type JobSite = 'linkedin' | 'stepstone';

/** The background fields the API stores with each saved job (no API address, no theme). */
export interface JobProfile {
  qualification: Profile['qualification'];
  degreeWithinLastThreeYears: boolean;
  experienceYearsInLastFive: number;
  itExperienceYearsInLastSeven: number;
  age: number;
  hasChildren: boolean;
}

export function jobProfile(p: Profile): JobProfile {
  return {
    qualification: p.qualification,
    degreeWithinLastThreeYears: p.degreeWithinLastThreeYears,
    experienceYearsInLastFive: p.experienceYearsInLastFive,
    itExperienceYearsInLastSeven: p.itExperienceYearsInLastSeven,
    age: p.age,
    hasChildren: p.hasChildren,
  };
}

export interface CheckSummary {
  evaluatedOn: string;
  routes: { route: string; status: RouteStatus }[];
  best: { route: string; status: RouteStatus } | null;
  monthlyNetCents: number | null;
  netPayProvisional: boolean;
  thresholds: { code: string; amountCents: number; legalBasis: string; sourceUrl: string }[];
}

export type CheckTrigger = 'SAVED' | 'RULES_CHANGED' | 'PROFILE_CHANGED';

export interface CheckView {
  checkedAt: string;
  trigger: CheckTrigger;
  summary: CheckSummary;
}

export interface SavedJob {
  id: string;
  url: string;
  site: string;
  title: string;
  location: string | null;
  annualSalaryEur: number;
  isco08Code: string | null;
  profile: JobProfile;
  savedAt: string;
  latest: CheckView;
  history: CheckView[];
  unreadAlerts: number;
  sourcesUnderReview: { title: string; url: string; detectedAt: string }[];
}

export interface ChartThreshold {
  code: string;
  amountCents: number;
  validFrom: string;
  validTo: string | null;
  legalBasis: string;
  sourceUrl: string;
}

export interface SavedJobsResponse {
  evaluatedOn: string;
  jobs: SavedJob[];
  thresholds: { inForce: ChartThreshold[]; upcoming: ChartThreshold[] };
}

export interface ResultChange {
  kind: 'ROUTE_STATUS' | 'BEST_ROUTE' | 'THRESHOLD' | 'NET_PAY';
  code: string | null;
  before: string | number | null;
  after: string | number | null;
  message: string;
}

export interface JobAlert {
  id: string;
  createdAt: string;
  readAt: string | null;
  changes: ResultChange[];
  job: { id: string; title: string; url: string };
}

export interface SaveJobInput {
  url: string;
  site: JobSite;
  title: string;
  location?: string;
  annualSalaryEur: number;
  isco08Code?: string;
  profile: JobProfile;
}

/** 32 random bytes, base64url without padding: the format the API accepts. */
export function newClientKey(random: (bytes: Uint8Array<ArrayBuffer>) => Uint8Array = (b) => crypto.getRandomValues(b)): string {
  const bytes = random(new Uint8Array(32));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * This browser's key for the saved-jobs API, created on first use. It stays in local storage
 * (not sync), so it never leaves this browser except in requests to the API you chose.
 */
export async function clientKey(): Promise<string> {
  const stored = (await chrome.storage.local.get(CLIENT_KEY))[CLIENT_KEY];
  if (typeof stored === 'string' && stored.length === 43) return stored;
  const key = newClientKey();
  await chrome.storage.local.set({ [CLIENT_KEY]: key });
  return key;
}

/**
 * One URL per ad, so saving it from a search page and from its own page is the same job.
 * LinkedIn: /jobs/view/<id>/ from the path or the currentJobId of a search page.
 * StepStone: the page without its query and hash.
 */
export function canonicalJobUrl(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  if (url.hostname === 'www.linkedin.com') {
    const id = /^\/jobs\/view\/(?:[^/]*?-)?(\d+)/.exec(url.pathname)?.[1] ?? url.searchParams.get('currentJobId');
    return id && /^\d+$/.test(id) ? `https://www.linkedin.com/jobs/view/${id}/` : null;
  }
  if (url.hostname === 'www.stepstone.de') return `${url.origin}${url.pathname}`;
  return null;
}

export function saveInput(job: JobInfo, href: string, site: JobSite, salaryEur: number, iscoCode: string | null, profile: Profile): SaveJobInput | null {
  const url = canonicalJobUrl(href);
  if (!url) return null;
  return {
    url,
    site,
    title: job.title.slice(0, 300),
    ...(job.location ? { location: job.location.slice(0, 200) } : {}),
    annualSalaryEur: Math.round(salaryEur * 100) / 100,
    ...(iscoCode ? { isco08Code: iscoCode } : {}),
    profile: jobProfile(profile),
  };
}

type Fetch = typeof fetch;

/** The saved-jobs endpoints. Used by the service worker and the Saved jobs page. */
export class SavedJobsApi {
  constructor(
    private readonly baseUrl: string,
    private readonly key: string,
    private readonly fetchFn: Fetch = (...args) => fetch(...args),
  ) {}

  private async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const base = this.baseUrl.replace(/\/+$/, '');
    const headers: Record<string, string> = { [CLIENT_KEY_HEADER]: this.key };
    if (body !== undefined) headers['content-type'] = 'application/json';
    const res = await this.fetchFn(`${base}${path}`, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => {
      throw new Error(`No answer from ${new URL(base).origin}`);
    });
    if (!res.ok) {
      const detail = await res.json().then((b: { message?: unknown }) => (typeof b.message === 'string' ? b.message : ''), () => '');
      throw new Error(detail || `${path} failed with HTTP ${res.status}`);
    }
    return (res.status === 204 ? undefined : await res.json()) as T;
  }

  list(url?: string): Promise<SavedJobsResponse> {
    return this.call('GET', `/v1/saved-jobs${url ? `?url=${encodeURIComponent(url)}` : ''}`);
  }
  save(input: SaveJobInput): Promise<SavedJob> {
    return this.call('POST', '/v1/saved-jobs', input);
  }
  remove(id: string): Promise<void> {
    return this.call('DELETE', `/v1/saved-jobs/${encodeURIComponent(id)}`);
  }
  updateProfile(profile: JobProfile): Promise<{ queued: number }> {
    return this.call('PUT', '/v1/saved-jobs/profile', { profile });
  }
  alerts(unreadOnly: boolean): Promise<JobAlert[]> {
    return this.call('GET', `/v1/alerts${unreadOnly ? '?unread=true' : ''}`);
  }
  markRead(ids?: string[]): Promise<{ updated: number }> {
    return this.call('POST', '/v1/alerts/read', ids ? { ids } : {});
  }
}

/** Text for the toolbar icon: the unread count, "99+" above that, nothing at zero. */
export function badgeText(unread: number): string {
  return unread <= 0 ? '' : unread > 99 ? '99+' : String(unread);
}

/** Alerts not shown as a notification yet, oldest first, and the ids to remember. */
export function newAlerts(alerts: JobAlert[], notified: string[]): { fresh: JobAlert[]; remember: string[] } {
  const seen = new Set(notified);
  const fresh = alerts.filter((a) => !seen.has(a.id)).reverse();
  // Only the ids still unread matter; the list stays as small as the unread alerts.
  return { fresh, remember: alerts.map((a) => a.id) };
}
