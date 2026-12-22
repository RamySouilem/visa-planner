import { bestStatus, type CheckResponse, type RouteStatus } from '../shared/types';

export type BadgeTone = 'green' | 'amber' | 'red' | 'grey';

export interface BadgeView {
  tone: BadgeTone;
  headline: string;
  netPerMonth: string | null;
  rentLine: string | null;
  routes: { name: string; status: RouteStatus; legalBasis: string; reasons: string[] }[];
  notes: string[];
  sources: { label: string; url: string }[];
  needsSalary: boolean;
  disclaimer: string | null;
}

const ROUTE_NAMES: Record<string, string> = {
  DE_BLUE_CARD: 'EU Blue Card',
  DE_BLUE_CARD_IT_NO_DEGREE: 'EU Blue Card, IT without a degree',
  DE_SKILLED_WORKER: 'Skilled worker',
  DE_PRACTICAL_EXPERIENCE: 'Practical experience',
};

const TONES: Record<RouteStatus, BadgeTone> = { ELIGIBLE: 'green', LIKELY: 'amber', UNKNOWN: 'grey', NOT_ELIGIBLE: 'red' };
const HEADLINES: Record<RouteStatus, string> = {
  ELIGIBLE: 'Visa route looks open',
  LIKELY: 'Visa route likely',
  UNKNOWN: 'Visa route unclear',
  NOT_ELIGIBLE: 'No visa route found',
};

const euro = new Intl.NumberFormat('en-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

export function formatEuroCents(cents: number): string {
  return euro.format(Math.round(cents / 100));
}

export function toBadgeView(result: CheckResponse): BadgeView {
  if (!result.ok) {
    return {
      tone: 'grey',
      headline: 'Visa Planner could not reach the API',
      netPerMonth: null,
      rentLine: null,
      routes: [],
      notes: [result.error, 'Check the API address in the extension popup.'],
      sources: [],
      needsSalary: false,
      disclaimer: null,
    };
  }

  const notes: string[] = [];
  if (result.isco) notes.push(`Occupation guessed from the title: ISCO-08 ${result.isco.code}, ${result.isco.label}.`);
  else notes.push('Could not match the job title to an occupation group, so shortage-occupation rules are not applied.');
  if (result.salaryUsedEur !== null) notes.push(`Checked with an annual gross of ${euro.format(result.salaryUsedEur)} (lower end of the range).`);

  const sources = new Map<string, string>();
  const routes = (result.eligibility?.routes ?? []).map((r) => {
    for (const t of r.thresholds) sources.set(t.sourceUrl, t.legalBasis);
    return {
      name: ROUTE_NAMES[r.route] ?? r.route,
      status: r.status,
      legalBasis: r.legalBasis,
      reasons: r.reasons.map((reason) => reason.message),
    };
  });
  for (const s of result.netPay?.sources ?? []) sources.set(s.sourceUrl, s.legalBasis);
  if (result.rent) sources.set(result.rent.source.url, result.rent.source.title);

  const status = bestStatus(result.eligibility?.routes ?? []);
  const flat = result.rent?.estimates.find((e) => e.rooms === 2) ?? result.rent?.estimates[0];
  const rentLine = result.rent && flat
    ? `${result.rent.matched ? result.rent.region.nameEn : 'Germany average'}: about ${euro.format(Number(flat.monthlyColdRentEur))} cold rent for ${flat.sizeM2} m² (census ${result.rent.referenceDate.slice(0, 4)})`
    : null;

  return {
    tone: status ? TONES[status] : 'grey',
    headline: status ? HEADLINES[status] : 'No salary in this ad',
    netPerMonth: result.netPay ? `${formatEuroCents(result.netPay.monthlyNetCents)} net / month` : null,
    rentLine,
    routes,
    notes,
    sources: Array.from(sources, ([url, label]) => ({ url, label })),
    needsSalary: result.salaryUsedEur === null,
    disclaimer: result.eligibility?.disclaimer ?? null,
  };
}
