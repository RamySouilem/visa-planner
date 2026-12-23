// @vitest-environment jsdom
import { extractJob } from './job';

const selectors = { title: ['h1'], location: ['.location'], salary: ['.salary'], description: ['.description'] };

const page = (body: string) => {
  document.documentElement.innerHTML = `<head></head><body>${body}</body>`;
  return document;
};

const jsonLd = (data: unknown) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`;

describe('extractJob', () => {
  it('reads a JobPosting with a salary range from JSON-LD', () => {
    const doc = page(
      jsonLd({
        '@context': 'https://schema.org',
        '@type': 'JobPosting',
        title: 'Senior Backend Engineer (m/w/d)',
        jobLocation: { '@type': 'Place', address: { addressLocality: 'München', addressCountry: 'DE' } },
        baseSalary: {
          '@type': 'MonetaryAmount',
          currency: 'EUR',
          value: { '@type': 'QuantitativeValue', minValue: 62000, maxValue: 78000, unitText: 'YEAR' },
        },
      }),
    );
    expect(extractJob(doc, selectors)).toEqual({
      title: 'Senior Backend Engineer (m/w/d)',
      location: 'München',
      salary: { annualMinEur: 62_000, annualMaxEur: 78_000, period: 'year' },
      country: 'DE',
    });
  });

  it('reads a salary from the JSON-LD description when there is no baseSalary', () => {
    const doc = page(jsonLd({ '@type': 'JobPosting', title: 'Dev', description: '<p>Unser Umsatz: 12 Mio. €</p><p><b>Vergütung:</b> 4.800 € brutto monatlich</p>' }));
    expect(extractJob(doc, selectors)?.salary).toEqual({ annualMinEur: 57_600, annualMaxEur: 57_600, period: 'month', fromDescription: true });
  });

  it('prefers a salary field on the page over the description', () => {
    const doc = page(`${jsonLd({ '@type': 'JobPosting', title: 'Dev', description: '<p>Gehalt 50.000 € p.a.</p>' })}<div class="salary">60.000 € pro Jahr</div>`);
    expect(extractJob(doc, selectors)?.salary).toEqual({ annualMinEur: 60_000, annualMaxEur: 60_000, period: 'year' });
  });

  it('reads the page description without JSON-LD', () => {
    const doc = page('<h1>Dev</h1><div class="description"><p>Salary: <strong>€70k–€85k</strong> per year</p></div>');
    expect(extractJob(doc, selectors)?.salary).toMatchObject({ annualMinEur: 70_000, annualMaxEur: 85_000, fromDescription: true });
  });

  it('runs nothing from the JSON-LD description', () => {
    const doc = page(jsonLd({ '@type': 'JobPosting', title: 'Dev', description: '<img src=x onerror="window.__pwned=1"><p>Gehalt 60.000 €</p>' }));
    expect(extractJob(doc, selectors)?.salary?.annualMinEur).toBe(60_000);
    expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined();
  });

  it('reads the country from JSON-LD, or from the end of the location line', () => {
    const fromJsonLd = page(jsonLd({ '@type': 'JobPosting', title: 'Dev', jobLocation: { address: { addressLocality: 'Vilnius', addressCountry: 'LT' } } }));
    expect(extractJob(fromJsonLd, selectors)?.country).toBe('LT');
    const fromText = page('<h1>.NET developer</h1><div class="location">Vilnius, Vilniaus, Lithuania</div>');
    expect(extractJob(fromText, selectors)).toMatchObject({ location: 'Vilnius, Vilniaus, Lithuania', country: 'LT' });
    expect(extractJob(page('<h1>Dev</h1><div class="location">Berlin</div>'), selectors)?.country).toBeNull();
  });

  it('finds a JobPosting inside @graph and annualises a monthly salary', () => {
    const doc = page(
      jsonLd({
        '@graph': [
          { '@type': 'Organization', name: 'Acme' },
          {
            '@type': 'JobPosting',
            title: 'DevOps Engineer',
            jobLocation: [{ address: { addressLocality: 'Berlin' } }],
            baseSalary: { currency: 'EUR', value: { value: '5000', unitText: 'MONTH' } },
          },
        ],
      }),
    );
    expect(extractJob(doc, selectors)?.salary).toMatchObject({ annualMinEur: 60_000, period: 'month' });
  });

  it('ignores salaries in other currencies', () => {
    const doc = page(jsonLd({ '@type': 'JobPosting', title: 'Dev', baseSalary: { currency: 'USD', value: { value: 100000 } } }));
    expect(extractJob(doc, selectors)?.salary).toBeNull();
  });

  it('falls back to page text when there is no JSON-LD', () => {
    const doc = page('<h1> Frontend Developer </h1><div class="location">Hamburg</div><div class="salary">€55,000/yr - €65,000/yr</div>');
    expect(extractJob(doc, selectors)).toMatchObject({
      title: 'Frontend Developer',
      location: 'Hamburg',
      salary: { annualMinEur: 55_000, annualMaxEur: 65_000 },
    });
  });

  it('skips broken JSON-LD and returns null without a title', () => {
    expect(extractJob(page('<script type="application/ld+json">{broken</script>'), selectors)).toBeNull();
  });
});
