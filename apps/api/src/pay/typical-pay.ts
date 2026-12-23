import { normalizePlace } from '../rent/match-region.js';

/**
 * Typical pay for a job ad: the median gross pay of full-time employees in its region, for its
 * occupation group where we have one. Pure functions; the service loads the rows.
 */

export interface PayRegion {
  slug: string;
  name: string;
  nameEn: string;
  kind: string;
  parentSlug: string | null;
}

export interface PayFigure {
  regionSlug: string;
  /** KldB 2010 occupation group code, or "ALL". */
  occupation: string;
  medianCents: number;
}

export interface OccupationGroup {
  kldb: string;
  label: string;
}

const IT_GROUP: OccupationGroup = { kldb: '43', label: 'IT occupations' };

/**
 * ISCO-08 unit group (as the extension guesses it from the title) to KldB 2010 occupation area.
 * Our own mapping by group titles: every ICT group the extension can guess (ICT managers 133x,
 * ICT professionals 25xx, ICT technicians 35xx) falls in KldB area 43, "Informatik-, Informations-
 * und Kommunikationstechnologieberufe". Other codes have no figure and get all occupations.
 */
export function occupationForIsco(isco08: string | null): OccupationGroup | null {
  if (!isco08) return null;
  return /^(133|25|35)/.test(isco08) ? IT_GROUP : null;
}

/** The region a location names, most specific first ("Munich, Bavaria, Germany" → Munich). */
export function findPayRegion<T extends PayRegion>(location: string, regions: T[]): T | null {
  const parts = location.split(/[,;/|]/).map((part) => part.replace(/\((remote|hybrid|on-?site|vor ort)\)/gi, ''));
  for (const part of parts) {
    const wanted = normalizePlace(part);
    if (!wanted) continue;
    const region = regions.find((r) => [r.slug, r.name, r.nameEn].some((n) => normalizePlace(n) === wanted));
    if (region) return region;
  }
  return null;
}

export type PayMethod = 'REGION_OCCUPATION' | 'NATIONAL_OCCUPATION' | 'SCALED_OCCUPATION' | 'REGION_ALL';

export interface TypicalPay {
  /** The region whose figures were used: the matched city, its state, or Germany. */
  region: PayRegion;
  occupation: OccupationGroup | null;
  method: PayMethod;
  monthlyCents: number;
  /** Monthly figure times 12, rounded to the nearest 100 euros. */
  annualEur: number;
  /** One sentence on what the figure is, for the panel. */
  basis: string;
}

const round100 = (cents: number) => Math.round(cents / 10_000) * 100;

/**
 * Picks the most specific figure: the region's own figure for the occupation; failing that, the
 * national occupation figure scaled by how the region's overall median compares with Germany's
 * (our own calculation, labelled as such); with no occupation, the region's overall median.
 * Falls back from a city to its state, and from there to Germany.
 */
export function typicalPay(
  location: string | null,
  isco08: string | null,
  regions: PayRegion[],
  figures: PayFigure[],
): TypicalPay | null {
  const bySlug = new Map(regions.map((r) => [r.slug, r]));
  const figure = (slug: string, occupation: string) =>
    figures.find((f) => f.regionSlug === slug && f.occupation === occupation)?.medianCents ?? null;

  const germany = bySlug.get('germany');
  const nationalAll = figure('germany', 'ALL');
  if (!germany || nationalAll === null) return null;

  let region = (location && findPayRegion(location, regions)) || germany;
  if (figure(region.slug, 'ALL') === null) region = (region.parentSlug && bySlug.get(region.parentSlug)) || germany;
  if (figure(region.slug, 'ALL') === null) region = germany;
  const regionAll = figure(region.slug, 'ALL')!;

  const occupation = occupationForIsco(isco08);
  const place = region.slug === 'germany' ? 'Germany' : region.nameEn;
  const result = (method: PayMethod, monthlyCents: number, basis: string): TypicalPay => ({
    region,
    occupation,
    method,
    monthlyCents,
    annualEur: round100(monthlyCents * 12),
    basis,
  });

  if (occupation) {
    const national = figure('germany', occupation.kldb);
    if (region.slug === 'germany' && national !== null) {
      return result('NATIONAL_OCCUPATION', national, `Median pay for ${occupation.label} in Germany.`);
    }
    const own = figure(region.slug, occupation.kldb);
    if (own !== null) return result('REGION_OCCUPATION', own, `Median pay for ${occupation.label} in ${place}.`);
    if (national !== null) {
      const scaled = Math.round((national * regionAll) / nationalAll);
      return result(
        'SCALED_OCCUPATION',
        scaled,
        `Estimate: the German median for ${occupation.label}, adjusted to the overall pay level in ${place} (our calculation).`,
      );
    }
  }
  return result('REGION_ALL', regionAll, `Median pay for all full-time jobs in ${place}, not only this occupation.`);
}
