import type { RouteStatus } from '../shared/types';
import type { ChartThreshold, CheckTrigger, SavedJob } from '../shared/saved';

export type Tone = 'green' | 'amber' | 'red' | 'grey';

export const ROUTE_NAMES: Record<string, string> = {
  DE_BLUE_CARD: 'EU Blue Card',
  DE_BLUE_CARD_IT_NO_DEGREE: 'EU Blue Card, IT without a degree',
  DE_SKILLED_WORKER: 'Skilled worker',
  DE_PRACTICAL_EXPERIENCE: 'Practical experience',
};

export const STATUS: Record<RouteStatus, { label: string; tone: Tone }> = {
  ELIGIBLE: { label: 'Eligible', tone: 'green' },
  LIKELY: { label: 'Likely', tone: 'amber' },
  UNKNOWN: { label: 'Unclear', tone: 'grey' },
  NOT_ELIGIBLE: { label: 'Not eligible', tone: 'red' },
};

export const TRIGGERS: Record<CheckTrigger, string> = {
  SAVED: 'Saved',
  RULES_CHANGED: 'Rule change',
  PROFILE_CHANGED: 'Profile change',
};

export const THRESHOLD_NAMES: Record<string, string> = {
  DE_BLUE_CARD_STANDARD: 'Blue Card',
  DE_BLUE_CARD_REDUCED: 'Blue Card, reduced',
};

/** The job's best route as the badge shows it, "No visa route" when every route is closed. */
export function bestOf(job: SavedJob): { name: string; status: string; tone: Tone; code: RouteStatus } {
  const best = job.latest.summary.best;
  if (!best) return { name: 'No visa route', status: STATUS.NOT_ELIGIBLE.label, tone: 'red', code: 'NOT_ELIGIBLE' };
  return { name: ROUTE_NAMES[best.route] ?? best.route, status: STATUS[best.status].label, tone: STATUS[best.status].tone, code: best.status };
}

export const euro = new Intl.NumberFormat('en-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

/** "€50.7k", "€102k". */
export function shortEuro(amountEur: number): string {
  const k = amountEur / 1000;
  return `€${k >= 100 ? Math.round(k) : (Math.round(k * 10) / 10).toLocaleString('en-GB')}k`;
}

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
/** "1 Jan 2027" from an ISO date or timestamp. */
export const formatDate = (iso: string) => dateFormat.format(new Date(iso));

/** Ends of a shared salary axis with room around the data, on 5,000 EUR steps. */
export function salaryAxis(valuesEur: number[]): { min: number; max: number; at: (eur: number) => number; ticks: number[] } {
  const step = 5000;
  const lo = Math.max(0, Math.floor((Math.min(...valuesEur) * 0.92) / step) * step);
  const hi = Math.max(lo + step, Math.ceil((Math.max(...valuesEur) * 1.05) / step) * step);
  const span = hi - lo;
  // About five labelled ticks, on round steps.
  const tickStep = [5000, 10000, 20000, 25000, 50000].find((s) => span / s <= 6) ?? 100000;
  const ticks: number[] = [];
  for (let t = Math.ceil(lo / tickStep) * tickStep; t <= hi; t += tickStep) ticks.push(t);
  return { min: lo, max: hi, at: (eur) => ((eur - lo) / span) * 100, ticks };
}

export interface ThresholdLine {
  key: string;
  label: string;
  amountEur: number;
  upcoming: boolean;
  /** Row of the label above the plot, so close labels do not overlap. */
  labelRow: number;
  title: string;
}

/** Labels closer than this (percent of the width) go on separate rows. */
const LABEL_GAP = 18;

export function thresholdLines(thresholds: SavedJobsLike['thresholds'], at: (eur: number) => number): ThresholdLine[] {
  const line = (t: ChartThreshold, upcoming: boolean): Omit<ThresholdLine, 'labelRow'> => {
    const name = THRESHOLD_NAMES[t.code] ?? t.code;
    const amountEur = t.amountCents / 100;
    return {
      key: `${t.code}-${t.validFrom}`,
      label: upcoming ? `${name} ${shortEuro(amountEur)} from ${formatDate(t.validFrom)}` : `${name} ${shortEuro(amountEur)}`,
      amountEur,
      upcoming,
      title: `${name}: ${euro.format(amountEur)} a year, ${upcoming ? `from ${formatDate(t.validFrom)}` : 'in force now'} (${t.legalBasis})`,
    };
  };
  const lines = [...thresholds.inForce.map((t) => line(t, false)), ...thresholds.upcoming.map((t) => line(t, true))].sort((a, b) => a.amountEur - b.amountEur);
  const rows: number[][] = [];
  return lines.map((l) => {
    const x = at(l.amountEur);
    let row = rows.findIndex((taken) => taken.every((other) => Math.abs(other - x) >= LABEL_GAP));
    if (row === -1) row = rows.push([]) - 1;
    rows[row]!.push(x);
    return { ...l, labelRow: row };
  });
}

type SavedJobsLike = { thresholds: { inForce: ChartThreshold[]; upcoming: ChartThreshold[] } };
