import { ResponseCache } from './cache';
import { guessIsco, iscoOption } from './isco';
import type { CheckRequest, CheckResponse, EligibilityResponse, NetPayResponse, Profile, RentResponse, TypicalPayResponse } from './types';

type Fetch = typeof fetch;

/** How long one API call may take before the badge shows an error instead of loading forever. */
export const REQUEST_TIMEOUT_MS = 10_000;

/** Answers shared by every check in this service worker. */
export const apiCache = new ResponseCache();

/**
 * GET without a body, POST with one. Answers are cached by URL, body and UTC date, because the
 * thresholds in force change at midnight UTC (for example on 1 January).
 */
function json<T>(fetchFn: Fetch, cache: ResponseCache, url: string, body?: unknown): Promise<T> {
  const key = `${new Date().toISOString().slice(0, 10)} ${url} ${body === undefined ? '' : JSON.stringify(body)}`;
  return cache.get(key, () => fetchJson<T>(fetchFn, url, body));
}

async function fetchJson<T>(fetchFn: Fetch, url: string, body?: unknown): Promise<T> {
  const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const init: RequestInit =
    body === undefined
      ? { signal }
      : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal };
  const res = await fetchFn(url, init).catch(() => {
    throw new Error(`No answer from ${new URL(url).origin}`);
  });
  if (!res.ok) throw new Error(`${new URL(url).pathname} failed with HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** Calls the API for one job ad. Runs in the background service worker. */
export async function runCheck(
  request: CheckRequest,
  profile: Profile,
  fetchFn: Fetch = fetch,
  cache: ResponseCache = apiCache,
): Promise<CheckResponse> {
  const base = profile.apiBaseUrl.replace(/\/+$/, '');
  // A correction from the user wins over the guess; an unknown code counts as "none of these".
  const override = request.iscoOverride;
  const corrected = override !== undefined;
  const isco = corrected ? (typeof override === 'string' ? iscoOption(override) : null) : guessIsco(request.job.title);
  const iscoSource = corrected ? ('user' as const) : ('title' as const);
  const ad = request.job.salary;
  const salary = request.salaryOverrideEur ?? ad?.annualMinEur ?? null;
  const salarySource = request.salaryOverrideEur !== undefined ? ('user' as const) : ad ? (ad.fromDescription ? ('description' as const) : ('ad' as const)) : null;
  const adSalary = ad ? { annualMinEur: ad.annualMinEur, annualMaxEur: ad.annualMaxEur } : null;

  try {
    const rentPromise = request.job.location
      ? json<RentResponse>(fetchFn, cache, `${base}/v1/rent?location=${encodeURIComponent(request.job.location)}`)
      : Promise.resolve(null);

    if (salary === null) {
      // A suggestion the user can accept; a failure here only means no suggestion.
      const query = new URLSearchParams();
      if (request.job.location) query.set('location', request.job.location);
      if (isco) query.set('isco08', isco.code);
      const [rent, salarySuggestion] = await Promise.all([
        rentPromise,
        json<TypicalPayResponse>(fetchFn, cache, `${base}/v1/pay/typical?${query}`).catch(() => null),
      ]);
      return { ok: true, profile, isco, iscoSource, salaryUsedEur: null, salarySource: null, adSalary, eligibility: null, netPay: null, rent, salarySuggestion };
    }

    const annualSalaryEur = Math.round(salary * 100) / 100;
    const [eligibility, netPay, rent] = await Promise.all([
      json<EligibilityResponse>(fetchFn, cache, `${base}/v1/eligibility`, {
        annualSalaryEur,
        qualification: profile.qualification,
        ...(isco ? { isco08Code: isco.code } : {}),
        degreeWithinLastThreeYears: profile.degreeWithinLastThreeYears,
        experienceYearsInLastFive: profile.experienceYearsInLastFive,
        itExperienceYearsInLastSeven: profile.itExperienceYearsInLastSeven,
        age: profile.age,
      }),
      json<NetPayResponse>(fetchFn, cache, `${base}/v1/net-pay`, {
        annualSalaryEur,
        hasChildren: profile.hasChildren,
        age: profile.age,
      }).catch(() => null),
      rentPromise,
    ]);
    return { ok: true, profile, isco, iscoSource, salaryUsedEur: annualSalaryEur, salarySource, adSalary, eligibility, netPay, rent };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
