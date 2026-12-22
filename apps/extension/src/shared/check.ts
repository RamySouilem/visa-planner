import { guessIsco } from './isco';
import type { CheckRequest, CheckResponse, EligibilityResponse, NetPayResponse, Profile, RentResponse } from './types';

type Fetch = typeof fetch;

/** GET without a body, POST with one. */
async function json<T>(fetchFn: Fetch, url: string, body?: unknown): Promise<T> {
  const init = body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
  const res = await fetchFn(url, init).catch(() => {
    throw new Error(`No answer from ${new URL(url).origin}`);
  });
  if (!res.ok) throw new Error(`${new URL(url).pathname} failed with HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** Calls the API for one job ad. Runs in the background service worker. */
export async function runCheck(request: CheckRequest, profile: Profile, fetchFn: Fetch = fetch): Promise<CheckResponse> {
  const base = profile.apiBaseUrl.replace(/\/+$/, '');
  const isco = guessIsco(request.job.title);
  const salary = request.salaryOverrideEur ?? request.job.salary?.annualMinEur ?? null;

  try {
    const rentPromise = request.job.location
      ? json<RentResponse>(fetchFn, `${base}/v1/rent?location=${encodeURIComponent(request.job.location)}`)
      : Promise.resolve(null);

    if (salary === null) {
      return { ok: true, profile, isco, salaryUsedEur: null, eligibility: null, netPay: null, rent: await rentPromise };
    }

    const annualSalaryEur = Math.round(salary * 100) / 100;
    const [eligibility, netPay, rent] = await Promise.all([
      json<EligibilityResponse>(fetchFn, `${base}/v1/eligibility`, {
        annualSalaryEur,
        qualification: profile.qualification,
        ...(isco ? { isco08Code: isco.code } : {}),
        degreeWithinLastThreeYears: profile.degreeWithinLastThreeYears,
        experienceYearsInLastFive: profile.experienceYearsInLastFive,
        itExperienceYearsInLastSeven: profile.itExperienceYearsInLastSeven,
        age: profile.age,
      }),
      json<NetPayResponse>(fetchFn, `${base}/v1/net-pay`, {
        annualSalaryEur,
        hasChildren: profile.hasChildren,
        age: profile.age,
      }).catch(() => null),
      rentPromise,
    ]);
    return { ok: true, profile, isco, salaryUsedEur: annualSalaryEur, eligibility, netPay, rent };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
