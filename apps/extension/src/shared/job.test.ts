// @vitest-environment jsdom
import { extractJob } from './job';

const selectors = { title: ['h1'], location: ['.location'], salary: ['.salary'] };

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
      extractedFrom: 'json-ld',
    });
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
      extractedFrom: 'page',
    });
  });

  it('skips broken JSON-LD and returns null without a title', () => {
    expect(extractJob(page('<script type="application/ld+json">{broken</script>'), selectors)).toBeNull();
  });
});
