import type { RouteResult } from '../rules/types.js';
import { type CheckSummary, compareSummaries, summarize } from './summary.js';

const route = (r: RouteResult['route'], status: RouteResult['status'], thresholds: RouteResult['thresholds'] = []): RouteResult => ({
  route: r,
  legalBasis: '§ 18g AufenthG',
  status,
  requiresAgencyApproval: false,
  reasons: [],
  thresholds,
});

const reduced = (amountCents: number) => ({
  code: 'DE_BLUE_CARD_REDUCED',
  amountCents,
  legalBasis: '§ 18g Abs. 1 Satz 2 und Abs. 2 AufenthG',
  sourceUrl: 'https://www.gesetze-im-internet.de/aufenthg_2004/__18g.html',
});

describe('summarize', () => {
  it('picks the most favourable open route and collects each threshold once', () => {
    const summary = summarize(
      '2026-12-23',
      [
        route('DE_BLUE_CARD', 'NOT_ELIGIBLE', [reduced(4_593_420)]),
        route('DE_SKILLED_WORKER', 'LIKELY'),
        route('DE_BLUE_CARD_IT_NO_DEGREE', 'ELIGIBLE', [reduced(4_593_420)]),
      ],
      { monthlyNetCents: 290_000, provisional: false },
    );
    expect(summary.best).toEqual({ route: 'DE_BLUE_CARD_IT_NO_DEGREE', status: 'ELIGIBLE' });
    expect(summary.thresholds).toHaveLength(1);
    expect(summary.monthlyNetCents).toBe(290_000);
  });

  it('has no best route when every route is closed, and no net pay when it is unavailable', () => {
    const summary = summarize('2028-01-01', [route('DE_BLUE_CARD', 'NOT_ELIGIBLE')], null);
    expect(summary.best).toBeNull();
    expect(summary.monthlyNetCents).toBeNull();
  });
});

describe('compareSummaries', () => {
  const before: CheckSummary = summarize(
    '2026-12-31',
    [route('DE_BLUE_CARD', 'ELIGIBLE', [reduced(4_593_420)]), route('DE_SKILLED_WORKER', 'LIKELY')],
    { monthlyNetCents: 250_000, provisional: false },
  );

  it('reports nothing when the result is the same', () => {
    expect(compareSummaries(before, structuredClone(before))).toEqual([]);
  });

  it('reports a lost route, the new threshold and the best route, most important first', () => {
    const after = summarize(
      '2027-01-01',
      [route('DE_BLUE_CARD', 'NOT_ELIGIBLE', [reduced(4_810_860)]), route('DE_SKILLED_WORKER', 'LIKELY')],
      { monthlyNetCents: 250_050, provisional: true },
    );
    const changes = compareSummaries(before, after);
    expect(changes.map((c) => c.kind)).toEqual(['BEST_ROUTE', 'ROUTE_STATUS', 'THRESHOLD']);
    expect(changes[0]!.message).toBe('Best route changed from EU Blue Card (eligible) to Skilled worker (likely)');
    expect(changes[1]).toMatchObject({ code: 'DE_BLUE_CARD', before: 'ELIGIBLE', after: 'NOT_ELIGIBLE' });
    expect(changes[2]!.message).toContain('€45,934 → €48,109 a year');
  });

  it('reports net pay only when it moves by a euro a month or more', () => {
    const after = { ...before, monthlyNetCents: 250_099 };
    expect(compareSummaries(before, after)).toEqual([]);
    expect(compareSummaries(before, { ...before, monthlyNetCents: 248_000 })).toEqual([
      expect.objectContaining({ kind: 'NET_PAY', before: 250_000, after: 248_000 }),
    ]);
  });
});
