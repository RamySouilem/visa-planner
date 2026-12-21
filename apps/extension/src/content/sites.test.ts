import { detectJobSite } from './sites';

describe('detectJobSite', () => {
  it.each([
    ['https://www.linkedin.com/jobs/view/4012345678/', 'linkedin'],
    ['https://www.linkedin.com/jobs/search/?currentJobId=4012345678', 'linkedin'],
    ['https://www.stepstone.de/stellenangebote--Backend-Developer-Berlin-Acme--1234567-inline.html', 'stepstone'],
  ])('recognises %s', (url, expected) => {
    expect(detectJobSite(url)).toBe(expected);
  });

  it.each([
    'https://www.linkedin.com/feed/',
    'https://www.linkedin.com/jobs/search/',
    'https://www.stepstone.de/',
    'http://www.stepstone.de/stellenangebote--x--1.html',
    'https://example.com/jobs/view/1',
    'not a url',
  ])('ignores %s', (url) => {
    expect(detectJobSite(url)).toBeNull();
  });
});
