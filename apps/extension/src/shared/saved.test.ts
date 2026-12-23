import { badgeText, canonicalJobUrl, newAlerts, newClientKey, SavedJobsApi, saveInput, type JobAlert } from './saved';
import { DEFAULT_PROFILE } from './types';

describe('canonicalJobUrl', () => {
  it.each([
    ['https://www.linkedin.com/jobs/view/4012345678/?refId=abc', 'https://www.linkedin.com/jobs/view/4012345678/'],
    ['https://www.linkedin.com/jobs/view/backend-developer-at-acme-4012345678', 'https://www.linkedin.com/jobs/view/4012345678/'],
    ['https://www.linkedin.com/jobs/search/?currentJobId=4012345678&keywords=dev', 'https://www.linkedin.com/jobs/view/4012345678/'],
    ['https://www.stepstone.de/stellenangebote--Dev-Berlin--123-inline.html?rltr=1#x', 'https://www.stepstone.de/stellenangebote--Dev-Berlin--123-inline.html'],
  ])('%s', (href, expected) => {
    expect(canonicalJobUrl(href)).toBe(expected);
  });

  it.each(['http://www.stepstone.de/x', 'https://www.linkedin.com/feed/', 'https://example.com/jobs/1', 'not a url'])('rejects %s', (href) => {
    expect(canonicalJobUrl(href)).toBeNull();
  });
});

describe('saveInput', () => {
  it('sends the background fields only, never the API address or theme', () => {
    const input = saveInput(
      { title: 'Dev', location: 'Berlin', salary: null },
      'https://www.linkedin.com/jobs/view/1/',
      'linkedin',
      60000.456,
      '2512',
      DEFAULT_PROFILE,
    );
    expect(input).toEqual({
      url: 'https://www.linkedin.com/jobs/view/1/',
      site: 'linkedin',
      title: 'Dev',
      location: 'Berlin',
      annualSalaryEur: 60000.46,
      isco08Code: '2512',
      profile: { qualification: 'degree', degreeWithinLastThreeYears: false, experienceYearsInLastFive: 3, itExperienceYearsInLastSeven: 3, age: 30, hasChildren: false },
    });
  });
});

describe('newClientKey', () => {
  it('is 43 base64url characters', () => {
    expect(newClientKey((b) => b.fill(255))).toBe('_'.repeat(42) + '8');
    expect(newClientKey()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});

describe('SavedJobsApi', () => {
  it('sends the client key and JSON body', async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response('{"queued":2}', { status: 202 }));
    const api = new SavedJobsApi('http://localhost:3000/', 'k'.repeat(43), fetchFn);
    await expect(api.updateProfile({ ...DEFAULT_PROFILE })).resolves.toEqual({ queued: 2 });
    const [url, init] = fetchFn.mock.calls[0]!;
    expect(url).toBe('http://localhost:3000/v1/saved-jobs/profile');
    expect(init.method).toBe('PUT');
    expect(init.headers).toMatchObject({ 'x-client-key': 'k'.repeat(43), 'content-type': 'application/json' });
  });

  it('shows the API message when a call fails', async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response('{"message":"You can save up to 200 jobs"}', { status: 409 }));
    await expect(new SavedJobsApi('http://x', 'k', fetchFn).list()).rejects.toThrow('You can save up to 200 jobs');
  });

  it('accepts an empty 204 answer', async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    await expect(new SavedJobsApi('http://x', 'k', fetchFn).remove('id')).resolves.toBeUndefined();
  });
});

describe('alerts on the toolbar', () => {
  it('caps the badge text', () => {
    expect([0, 3, 120].map(badgeText)).toEqual(['', '3', '99+']);
  });

  it('notifies each alert once, oldest first', () => {
    const alert = (id: string) => ({ id }) as JobAlert;
    expect(newAlerts([alert('c'), alert('b'), alert('a')], ['a'])).toEqual({ fresh: [alert('b'), alert('c')], remember: ['c', 'b', 'a'] });
  });
});
