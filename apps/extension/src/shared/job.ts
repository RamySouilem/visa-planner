import { countryCode, countryFromLocation } from './country';
import { annualise, parseSalaryText, type ParsedSalary } from './salary';

export interface JobInfo {
  title: string;
  location: string | null;
  salary: ParsedSalary | null;
  /** ISO 3166-1 alpha-2 code of the ad's country, when the page names one. */
  country?: string | null;
}

type Json = Record<string, unknown>;

const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

function findJobPosting(node: unknown): Json | null {
  for (const item of asArray(node)) {
    if (!isObject(item)) continue;
    const type = asArray(item['@type']);
    if (type.includes('JobPosting')) return item;
    const nested = findJobPosting(item['@graph']);
    if (nested) return nested;
  }
  return null;
}

function locationFromJsonLd(posting: Json): string | null {
  for (const place of asArray(posting.jobLocation)) {
    if (!isObject(place)) continue;
    const address = place.address;
    if (isObject(address)) {
      const city = str(address.addressLocality);
      if (city) return city;
    }
    const name = str(place.name);
    if (name) return name;
  }
  return null;
}

function countryFromJsonLd(posting: Json): string | null {
  for (const place of asArray(posting.jobLocation)) {
    if (isObject(place) && isObject(place.address)) {
      const code = countryCode(place.address.addressCountry);
      if (code) return code;
    }
  }
  return null;
}

const UNIT_TO_PERIOD: Record<string, 'year' | 'month' | 'hour'> = { YEAR: 'year', MONTH: 'month', HOUR: 'hour' };

function salaryFromJsonLd(posting: Json): ParsedSalary | null {
  const base = posting.baseSalary;
  if (!isObject(base)) return null;
  const currency = str(base.currency) ?? (isObject(base.value) ? str(base.value.currency) : null);
  if (currency && currency.toUpperCase() !== 'EUR') return null;
  const value = base.value;
  if (!isObject(value)) return null;
  const unit = str(value.unitText)?.toUpperCase() ?? 'YEAR';
  const period = UNIT_TO_PERIOD[unit];
  if (!period) return null;
  const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN);
  const single = num(value.value);
  const min = Number.isFinite(num(value.minValue)) ? num(value.minValue) : single;
  const max = Number.isFinite(num(value.maxValue)) ? num(value.maxValue) : min;
  if (!Number.isFinite(min) || min <= 0) return null;
  return annualise(min, max, period);
}

/** Reads the schema.org JobPosting that LinkedIn and StepStone job pages embed as JSON-LD. */
export function extractFromJsonLd(doc: Document): JobInfo | null {
  for (const script of Array.from(doc.querySelectorAll('script[type="application/ld+json"]'))) {
    let data: unknown;
    try {
      data = JSON.parse(script.textContent ?? '');
    } catch {
      continue;
    }
    const posting = findJobPosting(data);
    const title = posting ? str(posting.title) : null;
    if (posting && title) {
      const location = locationFromJsonLd(posting);
      return {
        title,
        location,
        salary: salaryFromJsonLd(posting),
        country: countryFromJsonLd(posting) ?? countryFromLocation(location),
      };
    }
  }
  return null;
}

export interface PageSelectors {
  title: string[];
  location: string[];
  salary: string[];
}

const textOf = (doc: Document, selectors: string[]): string | null => {
  for (const selector of selectors) {
    const text = doc.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
    if (text) return text;
  }
  return null;
};

/**
 * Fallback when a page has no JSON-LD (LinkedIn's signed-in job view, for example). Selectors
 * change when the sites redesign; they live in sites.ts so they are easy to update.
 */
export function extractFromPage(doc: Document, selectors: PageSelectors): JobInfo | null {
  const title = textOf(doc, selectors.title);
  if (!title) return null;
  const salaryText = textOf(doc, selectors.salary);
  const location = textOf(doc, selectors.location);
  return {
    title,
    location,
    salary: salaryText ? parseSalaryText(salaryText) : null,
    country: countryFromLocation(location),
  };
}

export function extractJob(doc: Document, selectors: PageSelectors): JobInfo | null {
  const fromJsonLd = extractFromJsonLd(doc);
  if (fromJsonLd && !fromJsonLd.salary) {
    // Some ads state the salary only in the page text.
    const salaryText = textOf(doc, selectors.salary);
    if (salaryText) fromJsonLd.salary = parseSalaryText(salaryText);
  }
  return fromJsonLd ?? extractFromPage(doc, selectors);
}
