import type { RouteCode, RouteResult, RouteStatus } from '../rules/types.js';

/**
 * A compact record of one check of a saved job: what the person needs to see again later and
 * what a rules change can alter. Stored as JSON in saved_job_checks.summary.
 */
export interface CheckSummary {
  evaluatedOn: string;
  routes: { route: RouteCode; status: RouteStatus }[];
  /** The most favourable route, or null when none is open (every route NOT_ELIGIBLE). */
  best: { route: RouteCode; status: RouteStatus } | null;
  /** Null when net pay is not available for the evaluation year. */
  monthlyNetCents: number | null;
  netPayProvisional: boolean;
  /** Every threshold a route used, with the source it came from. */
  thresholds: { code: string; amountCents: number; legalBasis: string; sourceUrl: string }[];
}

export type ChangeKind = 'ROUTE_STATUS' | 'BEST_ROUTE' | 'THRESHOLD' | 'NET_PAY';

export interface ResultChange {
  kind: ChangeKind;
  /** Route or threshold code the change is about; null for net pay. */
  code: string | null;
  before: string | number | null;
  after: string | number | null;
  message: string;
}

/** Most favourable first, the same order the extension uses for its badge. */
const ORDER: RouteStatus[] = ['ELIGIBLE', 'LIKELY', 'UNKNOWN', 'NOT_ELIGIBLE'];

export const ROUTE_NAMES: Record<RouteCode, string> = {
  DE_BLUE_CARD: 'EU Blue Card',
  DE_BLUE_CARD_IT_NO_DEGREE: 'EU Blue Card, IT without a degree',
  DE_SKILLED_WORKER: 'Skilled worker',
  DE_PRACTICAL_EXPERIENCE: 'Practical experience',
};

const STATUS_NAMES: Record<RouteStatus, string> = {
  ELIGIBLE: 'eligible',
  LIKELY: 'likely',
  UNKNOWN: 'unclear',
  NOT_ELIGIBLE: 'not eligible',
};

const THRESHOLD_NAMES: Record<string, string> = {
  DE_BLUE_CARD_STANDARD: 'Blue Card salary threshold',
  DE_BLUE_CARD_REDUCED: 'Reduced Blue Card salary threshold',
  DE_BESCHV_6_EXPERIENCE: 'Practical experience salary threshold',
  DE_PENSION_CEILING: 'Pension contribution ceiling',
};

/** Net pay moves by a few cents whenever a rate changes; below a euro a month is not news. */
const NET_PAY_NOTICE_CENTS = 100;

export function summarize(
  evaluatedOn: string,
  routes: RouteResult[],
  netPay: { monthlyNetCents: number; provisional: boolean } | null,
): CheckSummary {
  const sorted = [...routes].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  const top = sorted[0];
  const thresholds = new Map<string, CheckSummary['thresholds'][number]>();
  for (const route of routes) {
    for (const t of route.thresholds) thresholds.set(t.code, { ...t });
  }
  return {
    evaluatedOn,
    routes: routes.map(({ route, status }) => ({ route, status })),
    best: top && top.status !== 'NOT_ELIGIBLE' ? { route: top.route, status: top.status } : null,
    monthlyNetCents: netPay?.monthlyNetCents ?? null,
    netPayProvisional: netPay?.provisional ?? false,
    thresholds: [...thresholds.values()].sort((a, b) => a.code.localeCompare(b.code)),
  };
}

const euro = (cents: number) =>
  new Intl.NumberFormat('en-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(
    Math.round(cents / 100),
  );

/**
 * What a person would want to hear about between two checks of the same job, most important
 * first. An empty list means the result is the same.
 */
export function compareSummaries(before: CheckSummary, after: CheckSummary): ResultChange[] {
  const changes: ResultChange[] = [];

  const bestName = (b: CheckSummary['best']) => (b ? `${ROUTE_NAMES[b.route]} (${STATUS_NAMES[b.status]})` : 'no route');
  if (before.best?.route !== after.best?.route || before.best?.status !== after.best?.status) {
    changes.push({
      kind: 'BEST_ROUTE',
      code: after.best?.route ?? before.best?.route ?? null,
      before: before.best ? `${before.best.route}:${before.best.status}` : null,
      after: after.best ? `${after.best.route}:${after.best.status}` : null,
      message: `Best route changed from ${bestName(before.best)} to ${bestName(after.best)}`,
    });
  }

  const previous = new Map(before.routes.map((r) => [r.route, r.status]));
  for (const { route, status } of after.routes) {
    const was = previous.get(route);
    if (was !== undefined && was !== status) {
      changes.push({
        kind: 'ROUTE_STATUS',
        code: route,
        before: was,
        after: status,
        message: `${ROUTE_NAMES[route]}: ${STATUS_NAMES[was]} → ${STATUS_NAMES[status]}`,
      });
    }
  }

  const oldThresholds = new Map(before.thresholds.map((t) => [t.code, t.amountCents]));
  for (const t of after.thresholds) {
    const was = oldThresholds.get(t.code);
    if (was !== undefined && was !== t.amountCents) {
      changes.push({
        kind: 'THRESHOLD',
        code: t.code,
        before: was,
        after: t.amountCents,
        message: `${THRESHOLD_NAMES[t.code] ?? t.legalBasis}: ${euro(was)} → ${euro(t.amountCents)} a year (${t.legalBasis})`,
      });
    }
  }

  if (
    before.monthlyNetCents !== null &&
    after.monthlyNetCents !== null &&
    Math.abs(after.monthlyNetCents - before.monthlyNetCents) >= NET_PAY_NOTICE_CENTS
  ) {
    changes.push({
      kind: 'NET_PAY',
      code: null,
      before: before.monthlyNetCents,
      after: after.monthlyNetCents,
      message: `Net pay: ${euro(before.monthlyNetCents)} → ${euro(after.monthlyNetCents)} a month`,
    });
  }
  return changes;
}
