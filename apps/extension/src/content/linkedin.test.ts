// @vitest-environment jsdom
import { extractLinkedInJob, linkedInJobId } from './linkedin';

const page = (body: string) => {
  document.body.innerHTML = body;
  return document;
};

const SEARCH = 'https://www.linkedin.com/jobs/search-results/?currentJobId=4100000002&keywords=Application%20Developer';

// Made-up class names on purpose: the reader must not depend on them.
const searchPage = `
  <ul>
    <li data-occludable-job-id="4100000001"><div class="x1">
      <a class="x2" href="/jobs/view/4100000001/?trk=a"><span aria-hidden="true">.NET Developer</span><span class="x3">.NET Developer with verification</span></a>
      <div class="x4">Noir</div><div class="x5">York (Remote)</div><div class="x6">45K GBP/yr - 65K GBP/yr</div><div>1 day ago</div>
    </div></li>
    <li data-occludable-job-id="4100000002"><div class="x1">
      <a class="x2" href="/jobs/view/4100000002/?trk=b"><span>.NET Developer</span></a>
      <div class="x4">TaskVerse</div><div class="x5">Germany (Remote)</div><div><span>Viewed</span> · <span>Be an early applicant</span></div>
    </div></li>
  </ul>
  <section class="x9">
    <div class="x10"><a href="https://www.linkedin.com/jobs/view/4100000002/"><span>.NET Developer</span></a></div>
    <div class="x11"><a href="/company/taskverse/">TaskVerse</a> • Germany (Remote)</div>
    <button>Save</button><button>Apply</button>
    <h2>About the job</h2><p>As a C# .NET Developer, you will help build backend services in Konstanz or Berlin.</p>
  </section>`;

describe('linkedInJobId', () => {
  it.each([
    [SEARCH, '4100000002'],
    ['https://www.linkedin.com/jobs/collections/recommended/?currentJobId=123', '123'],
    ['https://www.linkedin.com/jobs/view/4012345678/', '4012345678'],
    ['https://www.linkedin.com/jobs/view/net-developer-at-taskverse-4012345678', '4012345678'],
    ['https://www.linkedin.com/jobs/search/', null],
    ['https://www.linkedin.com/feed/', null],
  ])('%s → %s', (url, id) => {
    expect(linkedInJobId(url)).toBe(id);
  });
});

// The structure of LinkedIn's signed-in search page in December 2026, with classes, images and
// tracking removed and made-up ids and names.
const DEC_2026 = 'https://www.linkedin.com/jobs/search-results/?currentJobId=4500000123&keywords=Application%20Developer';
const dec2026Page = `
  <div><div><div></div><div><div><div><div><div>
    <a href="https://www.linkedin.com/company/acme-dev/life/" aria-label="Company, Acme Dev." componentkey="auto-binding-0000-4500000123"><div><p><span role="link">Acme Dev</span></p></div></a>
  </div></div><div><p><a href="https://www.linkedin.com/jobs/view/4500000123/">.NET Developer</a></p></div><div></div>
  <p><span>Germany</span><span> </span>·<span> </span><span><strong>3 hours ago</strong></span><span> </span>·<span> </span><span>21 people clicked apply</span></p>
  <div><p><span><span>Promoted by hirer · </span><span>Responses managed off LinkedIn</span></span></p></div></div>
  <div><div><a href="https://www.linkedin.com/"><span><span>Remote</span></span></a></div><div><a href="https://www.linkedin.com/"><span><span>Full-time</span></span></a></div></div>
  <div><a href="https://www.linkedin.com/safety/go/" aria-label="Apply on company website"><span><span>Apply</span></span></a></div>
  </div></div></div>
  <ul><li data-testid="carousel-child-container"><div><a href="/preload/guideOverlay/?jobPostingId=4500000123" componentkey="JobDetailsPage_JobMatchLastGuidePrompt_4500000123"><div><p>Show match details</p></div></a></div></li></ul>`;

describe('extractLinkedInJob', () => {
  it('reads the December 2026 search page header', () => {
    expect(extractLinkedInJob(page(dec2026Page), DEC_2026)).toEqual({ title: '.NET Developer', location: 'Germany', salary: null, country: 'DE' });
  });

  it('reads the selected ad from its links, not class names', () => {
    expect(extractLinkedInJob(page(searchPage), SEARCH)).toEqual({ title: '.NET Developer', location: 'Germany', salary: null, country: 'DE' });
  });

  it('does not take the neighbouring card’s salary or place', () => {
    const job = extractLinkedInJob(page(searchPage), SEARCH.replace('4100000002', '4100000001'));
    expect(job).toMatchObject({ title: '.NET Developer', location: 'York', country: null });
    // A salary in pounds is not read as euros.
    expect(job?.salary).toBeNull();
  });

  it('reads a city line and a euro salary', () => {
    const doc = page(`
      <div><a href="/jobs/view/77/">Backend Engineer (m/w/d)</a><div>Acme GmbH</div>
      <div>Berlin, Berlin, Germany (Hybrid)</div><div>€65K/yr - €80K/yr · Full-time</div><div>2 days ago · 31 applicants</div></div>`);
    expect(extractLinkedInJob(doc, 'https://www.linkedin.com/jobs/view/77/')).toEqual({
      title: 'Backend Engineer (m/w/d)',
      location: 'Berlin, Berlin, Germany',
      salary: { annualMinEur: 65_000, annualMaxEur: 80_000, period: 'year' },
      country: 'DE',
    });
  });

  it('reads a salary from the description when the ad has no salary field', () => {
    const doc = page(`
      <div><a href="/jobs/view/78/">Backend Engineer</a><div>Acme GmbH</div><div>Berlin, Germany</div></div>
      <div><div><h2>About the job</h2></div>
        <div><p>We raised €40M last year.</p><ul><li><strong>Gehalt:</strong> 64.000 – 76.000 € brutto/Jahr</li><li>€1,500 learning budget</li></ul></div></div>`);
    expect(extractLinkedInJob(doc, 'https://www.linkedin.com/jobs/view/78/')?.salary).toEqual({
      annualMinEur: 64_000,
      annualMaxEur: 76_000,
      period: 'year',
      fromDescription: true,
    });
  });

  it('prefers the salary field over the description', () => {
    const doc = page(`
      <div><a href="/jobs/view/79/">Backend Engineer</a><div>Berlin, Germany</div><div>€65K/yr - €80K/yr</div></div>
      <h2>About the job</h2><p>Gehalt: 50.000 € brutto/Jahr</p>`);
    expect(extractLinkedInJob(doc, 'https://www.linkedin.com/jobs/view/79/')?.salary).toEqual({ annualMinEur: 65_000, annualMaxEur: 80_000, period: 'year' });
  });

  it('finds an ad in another country', () => {
    const doc = page(`<div><a href="/jobs/view/5/">.NET developer</a><div>TGLAB</div><div>Vilnius, Vilniaus, Lithuania · 5 days ago · Over 100 applicants</div></div>`);
    expect(extractLinkedInJob(doc, 'https://www.linkedin.com/jobs/view/5/')).toMatchObject({ location: 'Vilnius, Vilniaus, Lithuania', country: 'LT' });
  });

  it('returns null until the ad has rendered', () => {
    expect(extractLinkedInJob(page('<div>Loading</div>'), SEARCH)).toBeNull();
    expect(extractLinkedInJob(page(searchPage), 'https://www.linkedin.com/feed/')).toBeNull();
  });
});
