import type { CheckResponse, Profile, RouteStatus } from '../shared/types';

export type BadgeTone = 'green' | 'amber' | 'red' | 'grey';

export interface RouteView {
  name: string;
  status: string;
  tone: BadgeTone;
  legalBasis: string;
  reasons: string[];
}

export interface BadgeView {
  tone: BadgeTone;
  /** Short text on the floating badge. */
  label: string;
  /** Muted text after the label, the monthly net pay when known. */
  detail: string | null;
  headline: string;
  /** The most favourable route, shown at the top of the panel; null when none is open. */
  best: RouteView | null;
  figures: { label: string; value: string; detail: string }[];
  /** The other routes checked. */
  routes: RouteView[];
  error: string | null;
  notes: string[];
  sources: { label: string; url: string }[];
  needsSalary: boolean;
  /** The result can be saved: the ad has a salary and the routes were checked. */
  saveable: boolean;
  /** What the check assumed about the user, e.g. "University degree, 3 years of work, age 30". */
  profile: string | null;
  disclaimer: string | null;
}

const ROUTE_NAMES: Record<string, string> = {
  DE_BLUE_CARD: 'EU Blue Card',
  DE_BLUE_CARD_IT_NO_DEGREE: 'EU Blue Card, IT without a degree',
  DE_SKILLED_WORKER: 'Skilled worker',
  DE_PRACTICAL_EXPERIENCE: 'Practical experience',
};

const ORDER: RouteStatus[] = ['ELIGIBLE', 'LIKELY', 'UNKNOWN', 'NOT_ELIGIBLE'];
const TONES: Record<RouteStatus, BadgeTone> = { ELIGIBLE: 'green', LIKELY: 'amber', UNKNOWN: 'grey', NOT_ELIGIBLE: 'red' };
const STATUS_LABELS: Record<RouteStatus, string> = {
  ELIGIBLE: 'Eligible',
  LIKELY: 'Likely',
  UNKNOWN: 'Unclear',
  NOT_ELIGIBLE: 'Not eligible',
};

const QUALIFICATIONS: Record<Profile['qualification'], string> = {
  degree: 'University degree',
  vocational: 'Vocational training',
  none: 'No recognised qualification',
};

function describeProfile(p: Profile): string {
  const years = (n: number) => `${n} year${n === 1 ? '' : 's'}`;
  return `${QUALIFICATIONS[p.qualification]}, ${years(p.experienceYearsInLastFive)} of work, ${years(p.itExperienceYearsInLastSeven)} in IT, age ${p.age}`;
}

const euro = new Intl.NumberFormat('en-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

const EMPTY: BadgeView = {
  tone: 'grey',
  label: '',
  detail: null,
  headline: '',
  best: null,
  figures: [],
  routes: [],
  error: null,
  notes: [],
  sources: [],
  needsSalary: false,
  saveable: false,
  profile: null,
  disclaimer: null,
};

export const LOADING_VIEW: BadgeView = { ...EMPTY, label: 'Checking this job…', headline: 'Checking this job…' };

export function toBadgeView(result: CheckResponse): BadgeView {
  if (!result.ok) {
    return {
      ...EMPTY,
      label: 'Visa Planner is offline',
      headline: 'Can’t reach the Visa Planner API',
      error: `${result.error}. Check that the API is running, or change its address in Settings.`,
    };
  }

  const notes: string[] = [];
  if (result.isco) notes.push(`Occupation guessed from the title: ISCO-08 ${result.isco.code}, ${result.isco.label}.`);
  else notes.push('The job title matched no occupation group, so shortage-occupation rules are skipped.');
  if (result.salaryUsedEur !== null) notes.push(`Checked with ${euro.format(result.salaryUsedEur)} a year, the lower end of the range.`);

  const sources = new Map<string, string>();
  // Best route first: the badge shows the most favourable one.
  const sorted = [...(result.eligibility?.routes ?? [])].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  const best = sorted[0]?.status;
  const routes = sorted.map((r): RouteView => {
    for (const t of r.thresholds) sources.set(t.sourceUrl, t.legalBasis);
    return {
      name: ROUTE_NAMES[r.route] ?? r.route,
      status: STATUS_LABELS[r.status],
      tone: TONES[r.status],
      legalBasis: r.legalBasis,
      reasons: r.reasons.map((reason) => reason.message),
    };
  });
  for (const s of result.netPay?.sources ?? []) sources.set(s.sourceUrl, s.legalBasis);
  if (result.rent) sources.set(result.rent.source.url, result.rent.source.title);

  const figures: BadgeView['figures'] = [];
  const estimate = result.netPay?.provisional === true;
  const monthly = result.netPay ? euro.format(Math.round(result.netPay.monthlyNetCents / 100)) : null;
  // A provisional figure is labelled everywhere it appears: the compact badge and the panel.
  const net = monthly && (estimate ? `≈${monthly}` : monthly);
  if (net) {
    const basis = 'Tax class I, statutory health insurance, no church tax';
    figures.push({
      label: estimate ? 'Net pay (estimate)' : 'Net pay',
      value: `${net} / month`,
      detail: estimate ? `${result.netPay?.provisionalNote ?? 'Estimate on last year\'s tax rules.'} ${basis}` : basis,
    });
  }
  const flat = result.rent?.estimates.find((e) => e.rooms === 2) ?? result.rent?.estimates[0];
  if (result.rent && flat) {
    figures.push({
      label: `Rent, ${flat.sizeM2} m²`,
      value: `${euro.format(Number(flat.monthlyColdRentEur))} / month`,
      detail: `${result.rent.matched ? result.rent.region.nameEn : 'Germany'} average cold rent, census ${result.rent.referenceDate.slice(0, 4)}`,
    });
  }

  const view: BadgeView = {
    ...EMPTY,
    figures,
    routes,
    notes,
    sources: Array.from(sources, ([url, label]) => ({ url, label })),
    profile: describeProfile(result.profile),
    disclaimer: result.eligibility?.disclaimer ?? null,
    saveable: result.salaryUsedEur !== null && result.eligibility !== null,
  };

  if (result.salaryUsedEur === null) {
    return { ...view, label: 'Add a salary to check', headline: 'This ad lists no salary', needsSalary: true };
  }
  if (!best || best === 'NOT_ELIGIBLE') {
    return { ...view, tone: best ? 'red' : 'grey', label: 'No visa route found', detail: net && `${net} net/mo${estimate ? ' (est.)' : ''}`, headline: 'No visa route found' };
  }
  const [top, ...others] = routes as [RouteView, ...RouteView[]];
  return {
    ...view,
    tone: top.tone,
    label: `${top.name}: ${top.status.toLowerCase()}`,
    detail: net && `${net} net/mo${estimate ? ' (est.)' : ''}`,
    headline: top.name,
    best: top,
    routes: others,
  };
}
