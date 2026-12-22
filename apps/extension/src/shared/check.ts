import { guessIsco } from './isco';
import type { CheckRequest, CheckResponse, EligibilityResponse, NetPayResponse, Profile, RentResponse } from './types';

type Fetch = typeof fetch;

async function postJson<T>(fetchFn: Fetch, url: string, body: unknown): Promise<T> {
  const res = await fetchFn(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return (await res.json()) as T;
}

async function getJson<T>(fetchFn: Fetch, url: string): Promise<T> {
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return (await res.json()) as T;
}

/** Calls the API for one job ad. Runs in the background service worker. */
export async function runCheck(request: CheckRequest, profile: Profile, fetchFn: Fetch = fetch): Promise<CheckResponse> {
  const base = profile.apiBaseUrl.replace(/\/+$/, '');
  const isco = guessIsco(request.job.title);
  const salary = request.salaryOverrideEur ?? request.job.salary?.annualMinEur ?? null;

  try {
    const rentPromise = request.job.location
      ? getJson<RentResponse>(fetchFn, `${base}/v1/rent?location=${encodeURIComponent(request.job.location)}`)
      : Promise.resolve(null);

    if (salary === null) {
      return { ok: true, isco, salaryUsedEur: null, eligibility: null, netPay: null, rent: await rentPromise };
    }

    const annualSalaryEur = Math.round(salary * 100) / 100;
    const [eligibility, netPay, rent] = await Promise.all([
      postJson<EligibilityResponse>(fetchFn, `${base}/v1/eligibility`, {
        annualSalaryEur,
        qualification: profile.qualification,
        ...(isco ? { isco08Code: isco.code } : {}),
        degreeWithinLastThreeYears: profile.degreeWithinLastThreeYears,
        experienceYearsInLastFive: profile.experienceYearsInLastFive,
        itExperienceYearsInLastSeven: profile.itExperienceYearsInLastSeven,
        age: profile.age,
      }),
      postJson<NetPayResponse>(fetchFn, `${base}/v1/net-pay`, {
        annualSalaryEur,
        hasChildren: profile.hasChildren,
        age: profile.age,
      }).catch(() => null),
      rentPromise,
    ]);
    return { ok: true, isco, salaryUsedEur: annualSalaryEur, eligibility, netPay, rent };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
