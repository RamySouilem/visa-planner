import type { BarPart, ScaleMark } from '../shared/charts';
import { ISCO_OPTIONS } from '../shared/isco';
import { plainCitation, plainReason } from '../shared/law';
import type { CheckResponse, CheckResult, Profile, RouteStatus, TypicalPayResponse } from '../shared/types';

export type BadgeTone = 'green' | 'amber' | 'red' | 'grey';

export interface RouteView {
  name: string;
  status: string;
  tone: BadgeTone;
  legalBasis: string;
  reasons: string[];
}

export interface SalarySuggestionView {
  annualEur: number;
  /** e.g. "€73,400". */
  amount: string;
  /** Where and for whom, e.g. "Typical for IT occupations in Munich". */
  label: string;
  /** What the figure is and how it was made. */
  basis: string;
  source: { label: string; url: string } | null;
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
  /** A plain explanation shown at the top of the panel, for badges that carry no check. */
  message: string | null;
  notes: string[];
  sources: { label: string; url: string }[];
  needsSalary: boolean;
  /** The salary the check used, which the user can correct. */
  salaryUsed: SalaryUsedView | null;
  /** The salary against the thresholds that apply, with the gap to the next one. */
  salary: SalaryView | null;
  /** Where the monthly gross pay goes: tax, social insurance, rent and what is left. */
  breakdown: { label: string; total: string; parts: BarPart[]; note: string | null } | null;
  /** The job category used, which the user can correct. */
  category: { selected: string; corrected: boolean; options: { value: string; label: string }[] } | null;
  /** Typical annual pay to offer in the salary field when the ad has none. */
  salarySuggestion: SalarySuggestionView | null;
  /** The result can be saved: the ad has a salary and the routes were checked. */
  saveable: boolean;
  /** What the check assumed about the user, e.g. "Degree · 3 yrs work · 3 yrs IT · age 30". */
  profile: string | null;
  disclaimer: string | null;
  /** While a check runs: the lookups in progress. null once there is a result. */
  loading: string[] | null;
}

export interface SalaryUsedView {
  annualEur: number;
  /** e.g. "€62,000 / yr". */
  amount: string;
  /** Where the figure came from, when that is worth saying: "From description", "Yours". */
  source: string | null;
  /** The ad's range, e.g. "€60,000–€75,000", shown as the source's tooltip. */
  range: string | null;
  /** The ad's own figure, offered back after the user typed another one. */
  ad: { annualEur: number; amount: string } | null;
}

export interface SalaryView {
  /** e.g. "€2,400 a year short of the standard Blue Card threshold". */
  summary: string;
  /** How far along to the next threshold, e.g. "95% there"; null when every one is met. */
  progress: string | null;
  tone: BadgeTone;
  salaryEur: number;
  marks: ScaleMark[];
  rows: { label: string; amount: string; status: string; met: boolean }[];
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
  degree: 'Degree',
  vocational: 'Vocational training',
  none: 'No recognised qualification',
};

function describeProfile(p: Profile): string {
  const years = (n: number) => `${n} yr${n === 1 ? '' : 's'}`;
  return `${QUALIFICATIONS[p.qualification]} · ${years(p.experienceYearsInLastFive)} work · ${years(p.itExperienceYearsInLastSeven)} IT · age ${p.age}`;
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
  message: null,
  notes: [],
  sources: [],
  needsSalary: false,
  salaryUsed: null,
  salary: null,
  breakdown: null,
  category: null,
  salarySuggestion: null,
  saveable: false,
  profile: null,
  disclaimer: null,
  loading: null,
};

export const LOADING_VIEW: BadgeView = { ...EMPTY, label: 'Checking this job…', headline: 'Checking this job…', loading: [] };

/**
 * The loading view for one ad, listing the lookups that are actually running, so the wait shows
 * the work behind it. Nothing is slowed down to show it.
 */
export function loadingView(job: { location: string | null; hasSalary: boolean }): BadgeView {
  const place = job.location ? ` in ${job.location}` : '';
  const loading = job.hasSalary
    ? ['Visa routes and salary thresholds', 'Net pay after tax', `Rent${place}`]
    : [`Typical pay${place}`, `Rent${place}`];
  return { ...LOADING_VIEW, loading };
}

/** Shown instead of a check when the ad names a country other than Germany. */
export function outsideGermanyView(countryName: string): BadgeView {
  return {
    ...EMPTY,
    label: 'Germany only for now',
    headline: `This job is in ${countryName}`,
    message: 'Only German jobs are checked so far. More countries are planned.',
  };
}

/** Shown when a job page has loaded but neither its JSON-LD nor its page text gave a job title. */
export const UNREADABLE_VIEW: BadgeView = {
  ...EMPTY,
  label: 'Can’t read this job ad',
  headline: 'Can’t read this job ad',
  message: 'The site’s layout may have changed. Reload, and if it stays, report the page address.',
};

// How the gap sentence names each threshold.
const THRESHOLD_NAMES: Record<string, string> = {
  DE_BLUE_CARD_STANDARD: 'the Blue Card',
  DE_BLUE_CARD_REDUCED: 'the reduced Blue Card',
  DE_BESCHV_6_EXPERIENCE: 'the practical experience route',
  DE_AGE_45_MINIMUM: 'the age-45 minimum',
};

const eurosFromCents = (cents: number) => euro.format(Math.round(cents / 100));

function salaryView(result: CheckResult): SalaryView | null {
  const position = result.eligibility?.salary;
  if (!position || position.milestones.length === 0) return null;
  const next = position.next;
  const metCount = position.milestones.filter((m) => m.met).length;
  const summary = next
    ? `${eurosFromCents(next.gapCents)} short of ${THRESHOLD_NAMES[next.code] ?? next.label}`
    : 'Above every threshold';
  // Rounded down, so a salary just short never reads as 100%.
  const progress = next && next.amountCents > 0 ? `${Math.floor((position.annualSalaryCents / next.amountCents) * 100)}% there` : null;
  return {
    summary,
    progress,
    // Green when everything is met, amber when at least one is, red when none is.
    tone: next === null ? 'green' : metCount > 0 ? 'amber' : 'red',
    salaryEur: position.annualSalaryCents / 100,
    marks: position.milestones.map((m) => ({ label: m.label, amountEur: m.amountCents / 100, met: m.met })),
    rows: position.milestones.map((m) => ({
      label: m.label,
      amount: eurosFromCents(m.amountCents),
      status: m.met ? 'Met' : `${eurosFromCents(m.gapCents)} short`,
      met: m.met,
    })),
  };
}

function salaryUsedView(result: CheckResult): SalaryUsedView | null {
  const used = result.salaryUsedEur;
  if (used === null) return null;
  const ad = result.adSalary;
  const isRange = ad !== null && ad.annualMaxEur > ad.annualMinEur;
  const source =
    result.salarySource === 'user' ? 'Yours' : result.salarySource === 'description' ? (isRange ? 'From description, low end' : 'From description') : isRange ? 'Low end' : null;
  return {
    annualEur: used,
    amount: `${euro.format(used)} / yr`,
    source,
    range: isRange && result.salarySource !== 'user' ? `${euro.format(ad.annualMinEur)}–${euro.format(ad.annualMaxEur)}` : null,
    ad: result.salarySource === 'user' && ad && ad.annualMinEur !== used ? { annualEur: ad.annualMinEur, amount: euro.format(ad.annualMinEur) } : null,
  };
}

function breakdownView(result: CheckResult, rentEur: number | null): BadgeView['breakdown'] {
  const pay = result.netPay;
  if (!pay?.tax || !pay.contributions || pay.annualGrossCents === undefined) return null;
  const month = (cents: number) => cents / 12 / 100;
  const net = month(pay.annualNetCents);
  const part = (label: string, value: number): BarPart => ({ label, value, amount: euro.format(Math.round(value)) });
  const parts = [part('Tax', month(pay.tax.totalCents)), part('Insurance', month(pay.contributions.totalCents))];
  let note: string | null = null;
  if (rentEur === null) {
    parts.push(part('Net', net));
  } else {
    const rent = Math.min(rentEur, net);
    parts.push(part('Rent', rent));
    if (rent < net) parts.push(part('Left', net - rent));
    else note = 'Average rent here is more than the net pay.';
  }
  return {
    label: 'Monthly gross',
    total: `${euro.format(Math.round(month(pay.annualGrossCents)))} / month`,
    parts,
    note,
  };
}

export function toBadgeView(result: CheckResponse): BadgeView {
  if (!result.ok) {
    return {
      ...EMPTY,
      label: 'Visa Planner is offline',
      headline: 'Can’t reach the API',
      error: `${result.error}. Is the API running at the address in Settings?`,
    };
  }

  const notes: string[] = [];
  // The category picker shows the category itself; a note is left only when there is none.
  if (!result.isco) notes.push('No job category, so shortage-occupation rules are skipped.');

  const sources = new Map<string, string>();
  // Best route first: the badge shows the most favourable one.
  const sorted = [...(result.eligibility?.routes ?? [])].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  const best = sorted[0]?.status;
  const routes = sorted.map((r): RouteView => {
    for (const t of r.thresholds) sources.set(t.sourceUrl, plainCitation(t.legalBasis));
    return {
      name: ROUTE_NAMES[r.route] ?? r.route,
      status: STATUS_LABELS[r.status],
      tone: TONES[r.status],
      legalBasis: plainCitation(r.legalBasis),
      reasons: r.reasons.map((reason) => plainReason(reason.message)),
    };
  });
  for (const s of result.netPay?.sources ?? []) sources.set(s.sourceUrl, plainCitation(s.legalBasis));
  if (result.rent) sources.set(result.rent.source.url, result.rent.source.title);

  const figures: BadgeView['figures'] = [];
  const estimate = result.netPay?.provisional === true;
  const monthly = result.netPay ? euro.format(Math.round(result.netPay.monthlyNetCents / 100)) : null;
  // A provisional figure is labelled everywhere it appears: the compact badge and the panel.
  const net = monthly && (estimate ? `≈${monthly}` : monthly);
  if (net) {
    const basis = 'Tax class I, public health insurance, no church tax';
    figures.push({
      label: estimate ? 'Net pay (estimate)' : 'Net pay',
      value: `${net} / month`,
      detail: estimate ? `${result.netPay?.provisionalNote ?? 'Estimate on last year\'s tax rules.'} ${basis}` : basis,
    });
  }
  const flat = result.rent?.estimates.find((e) => e.rooms === 2) ?? result.rent?.estimates[0];
  if (result.rent && flat) {
    const place = result.rent.matched ? result.rent.region.nameEn : 'Germany';
    const year = result.rent.referenceDate.slice(0, 4);
    figures.push({
      label: `Rent, ${flat.sizeM2} m²`,
      value: `${euro.format(Number(flat.monthlyColdRentEur))} / month`,
      detail: result.rent.measure === 'ASKING' ? `${place} asking rent, cold, ${year}` : `${place} census average, cold, ${year}`,
    });
  }

  const view: BadgeView = {
    ...EMPTY,
    figures,
    salaryUsed: salaryUsedView(result),
    salary: salaryView(result),
    breakdown: breakdownView(result, flat ? Number(flat.monthlyColdRentEur) : null),
    category: {
      selected: result.isco?.code ?? '',
      corrected: result.iscoSource === 'user',
      options: [
        // A code the list does not offer (from an older guess) is still shown as the current one.
        ...(result.isco && !ISCO_OPTIONS.some((o) => o.code === result.isco?.code) ? [result.isco] : []),
        ...ISCO_OPTIONS,
      ].map((o) => ({ value: o.code, label: `${o.label} (${o.code})` })).concat([{ value: '', label: 'None of these' }]),
    },
    routes,
    notes,
    sources: Array.from(sources, ([url, label]) => ({ url, label })),
    profile: describeProfile(result.profile),
    disclaimer: result.eligibility?.disclaimer ?? null,
    saveable: result.salaryUsedEur !== null && result.eligibility !== null,
  };

  if (result.salaryUsedEur === null) {
    return {
      ...view,
      label: 'Add a salary to check',
      headline: 'This ad lists no salary',
      needsSalary: true,
      salarySuggestion: result.salarySuggestion ? toSuggestionView(result.salarySuggestion) : null,
    };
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

function toSuggestionView(pay: TypicalPayResponse): SalarySuggestionView | null {
  if (!Number.isFinite(pay.annualEur) || pay.annualEur <= 0) return null;
  const who = pay.occupation ? pay.occupation.label : 'all jobs';
  const where = pay.region.slug === 'germany' ? 'Germany' : pay.region.nameEn;
  return {
    annualEur: pay.annualEur,
    amount: euro.format(pay.annualEur),
    label: `${pay.estimate ? 'Estimate' : 'Median'} for ${who} in ${where}`,
    basis: `${pay.basis} Median gross pay of full-time employees, ${pay.referenceDate.slice(0, 4)}, times 12.`,
    source: pay.source.url.startsWith('https://') ? { label: 'Federal Employment Agency pay statistics', url: pay.source.url } : null,
  };
}
