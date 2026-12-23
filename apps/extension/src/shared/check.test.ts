import { ResponseCache } from './cache';
import { apiCache, runCheck } from './check';
import { DEFAULT_PROFILE } from './types';

const job = {
  title: 'Senior Backend Engineer',
  location: 'München',
  salary: { annualMinEur: 62_000, annualMaxEur: 78_000, period: 'year' as const },
};

function fakeFetch() {
  const calls: { url: string; body?: unknown }[] = [];
  const fn = (async (url: string, init?: RequestInit) => {
    calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    return new Response(JSON.stringify({ routes: [], ok: true }), { status: 200 });
  }) as unknown as typeof fetch;
  return { fn, calls };
}

describe('runCheck', () => {
  beforeEach(() => apiCache.clear());

  it('sends the lower salary, the guessed ISCO code and the profile to the API', async () => {
    const { fn, calls } = fakeFetch();
    const result = await runCheck({ type: 'visa-planner/check', job }, DEFAULT_PROFILE, fn);

    expect(result).toMatchObject({ ok: true, salaryUsedEur: 62_000, isco: { code: '2512' } });
    const eligibility = calls.find((c) => c.url.endsWith('/v1/eligibility'));
    expect(eligibility?.body).toMatchObject({ annualSalaryEur: 62_000, qualification: 'degree', isco08Code: '2512', age: 30 });
    expect(calls.map((c) => c.url)).toContain('http://localhost:3000/v1/rent?location=M%C3%BCnchen');
  });

  it('says where the salary came from and keeps the ad’s range when the user overrides it', async () => {
    const { fn } = fakeFetch();
    const run = (request: Partial<Parameters<typeof runCheck>[0]>) => runCheck({ type: 'visa-planner/check', job, ...request }, DEFAULT_PROFILE, fn);
    expect(await run({})).toMatchObject({ salarySource: 'ad', adSalary: { annualMinEur: 62_000, annualMaxEur: 78_000 } });
    expect(await run({ job: { ...job, salary: { ...job.salary, fromDescription: true } } })).toMatchObject({ salarySource: 'description' });
    expect(await run({ salaryOverrideEur: 70_000 })).toMatchObject({ salaryUsedEur: 70_000, salarySource: 'user', adSalary: { annualMinEur: 62_000 } });
    expect(await run({ job: { ...job, salary: null } })).toMatchObject({ salarySource: null, adSalary: null });
  });

  it('only fetches rent and a salary suggestion when the ad has no salary', async () => {
    const { fn, calls } = fakeFetch();
    const result = await runCheck({ type: 'visa-planner/check', job: { ...job, salary: null } }, DEFAULT_PROFILE, fn);
    expect(result).toMatchObject({ ok: true, salaryUsedEur: null, eligibility: null, salarySuggestion: { ok: true } });
    expect(calls.map((c) => c.url).sort()).toEqual([
      'http://localhost:3000/v1/pay/typical?location=M%C3%BCnchen&isco08=2512',
      'http://localhost:3000/v1/rent?location=M%C3%BCnchen',
    ]);
  });

  it('still answers when the salary suggestion fails', async () => {
    const fn = (async (url: string) =>
      url.includes('/v1/pay/') ? new Response('nope', { status: 404 }) : new Response('{}', { status: 200 })) as unknown as typeof fetch;
    const result = await runCheck({ type: 'visa-planner/check', job: { ...job, salary: null } }, DEFAULT_PROFILE, fn);
    expect(result).toMatchObject({ ok: true, salarySuggestion: null });
  });

  it('sends a job category picked by the user instead of the guess', async () => {
    const { fn, calls } = fakeFetch();
    const result = await runCheck({ type: 'visa-planner/check', job, iscoOverride: '2513' }, DEFAULT_PROFILE, fn);
    expect(result).toMatchObject({ ok: true, isco: { code: '2513' }, iscoSource: 'user' });
    expect(calls.find((c) => c.url.endsWith('/v1/eligibility'))?.body).toMatchObject({ isco08Code: '2513' });
  });

  it('sends no category when the user picked none, or a code that is not offered', async () => {
    for (const iscoOverride of [null, '9999']) {
      apiCache.clear();
      const { fn, calls } = fakeFetch();
      const result = await runCheck({ type: 'visa-planner/check', job, iscoOverride }, DEFAULT_PROFILE, fn);
      expect(result).toMatchObject({ ok: true, isco: null, iscoSource: 'user' });
      expect(calls.find((c) => c.url.endsWith('/v1/eligibility'))?.body).not.toHaveProperty('isco08Code');
    }
  });

  it('uses a salary typed by the user', async () => {
    const { fn, calls } = fakeFetch();
    await runCheck({ type: 'visa-planner/check', job: { ...job, salary: null }, salaryOverrideEur: 51_000 }, DEFAULT_PROFILE, fn);
    expect(calls.find((c) => c.url.endsWith('/v1/net-pay'))?.body).toMatchObject({ annualSalaryEur: 51_000 });
  });

  it('reports API errors', async () => {
    const failing = (async () => new Response('nope', { status: 500 })) as unknown as typeof fetch;
    expect(await runCheck({ type: 'visa-planner/check', job }, DEFAULT_PROFILE, failing)).toMatchObject({
      ok: false,
      error: expect.stringMatching(/failed with HTTP 500$/),
    });
  });

  it('names the API address when nothing answers', async () => {
    const offline = (async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    expect(await runCheck({ type: 'visa-planner/check', job }, DEFAULT_PROFILE, offline)).toEqual({
      ok: false,
      error: 'No answer from http://localhost:3000',
    });
  });

  it('gives every request a timeout so a hung API cannot keep the badge loading', async () => {
    const signals: (AbortSignal | null | undefined)[] = [];
    const fn = (async (_url: string, init?: RequestInit) => {
      signals.push(init?.signal);
      return new Response(JSON.stringify({ routes: [] }), { status: 200 });
    }) as unknown as typeof fetch;
    await runCheck({ type: 'visa-planner/check', job }, DEFAULT_PROFILE, fn);
    expect(signals).toHaveLength(3);
    expect(signals.every((s) => s instanceof AbortSignal)).toBe(true);
  });

  it('reuses answers for the same ad and only asks for rent once when the salary changes', async () => {
    const { fn, calls } = fakeFetch();
    const cache = new ResponseCache();
    await runCheck({ type: 'visa-planner/check', job }, DEFAULT_PROFILE, fn, cache);
    await runCheck({ type: 'visa-planner/check', job }, DEFAULT_PROFILE, fn, cache);
    expect(calls).toHaveLength(3);

    await runCheck({ type: 'visa-planner/check', job, salaryOverrideEur: 70_000 }, DEFAULT_PROFILE, fn, cache);
    expect(calls.map((c) => c.url.replace(/\?.*/, ''))).toEqual([
      'http://localhost:3000/v1/rent',
      'http://localhost:3000/v1/eligibility',
      'http://localhost:3000/v1/net-pay',
      'http://localhost:3000/v1/eligibility',
      'http://localhost:3000/v1/net-pay',
    ]);
  });

  it('asks again after a profile change', async () => {
    const { fn, calls } = fakeFetch();
    const cache = new ResponseCache();
    await runCheck({ type: 'visa-planner/check', job }, DEFAULT_PROFILE, fn, cache);
    await runCheck({ type: 'visa-planner/check', job }, { ...DEFAULT_PROFILE, age: 40 }, fn, cache);
    expect(calls.filter((c) => c.url.endsWith('/v1/eligibility'))).toHaveLength(2);
  });
});
