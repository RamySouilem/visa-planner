// @vitest-environment jsdom
/**
 * axe-core over every screen of the extension: the badge's panel in each state, Settings and
 * Saved jobs. jsdom draws nothing, so colour contrast is left to shared/theme.test.ts, which
 * checks the theme tokens themselves.
 */
import axe from 'axe-core';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { mountBadge } from './content/badge';
import { loadingView, outsideGermanyView, toBadgeView, UNREADABLE_VIEW, type BadgeView } from './content/view';
import { App } from './popup/App';
import { SavedApp } from './saved/SavedApp';
import type { SavedJob, SavedJobsResponse } from './shared/saved';
import { DEFAULT_PROFILE, type CheckResult } from './shared/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function violations(context: axe.ElementContext = document): Promise<string[]> {
  const result = await axe.run(context, {
    rules: { 'color-contrast': { enabled: false } },
    resultTypes: ['violations'],
  });
  return result.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`));
}

const milestone = (code: string, label: string, amountCents: number, salaryCents: number) => ({
  code, route: 'DE_BLUE_CARD', label, amountCents, met: salaryCents >= amountCents, gapCents: Math.max(0, amountCents - salaryCents), legalBasis: 'x', sourceUrl: 'https://www.gesetze-im-internet.de/x',
});

const result: CheckResult = {
  ok: true,
  profile: DEFAULT_PROFILE,
  isco: { code: '2512', label: 'Software developers' },
  iscoSource: 'title',
  salaryUsedEur: 48_300,
  salarySource: 'ad',
  adSalary: { annualMinEur: 48_300, annualMaxEur: 48_300 },
  eligibility: {
    evaluatedOn: '2026-12-22',
    disclaimer: 'Not legal advice.',
    routes: [
      { route: 'DE_BLUE_CARD', legalBasis: '§ 18g Abs. 1 AufenthG', status: 'LIKELY', requiresAgencyApproval: false, reasons: [{ code: 'S', message: 'Salary is short.' }], thresholds: [{ code: 'DE_BLUE_CARD_STANDARD', amountCents: 5_070_000, legalBasis: 'BAnz', sourceUrl: 'https://www.bundesanzeiger.de/x' }] },
      { route: 'DE_SKILLED_WORKER', legalBasis: '§ 18b AufenthG', status: 'NOT_ELIGIBLE', requiresAgencyApproval: true, reasons: [], thresholds: [] },
    ],
    salary: {
      annualSalaryCents: 4_830_000,
      milestones: [milestone('DE_BESCHV_6_EXPERIENCE', 'Practical experience route', 4_563_000, 4_830_000), milestone('DE_BLUE_CARD_STANDARD', 'EU Blue Card', 5_070_000, 4_830_000)],
      next: milestone('DE_BLUE_CARD_STANDARD', 'EU Blue Card', 5_070_000, 4_830_000),
    },
  },
  netPay: {
    monthlyNetCents: 250_000, annualNetCents: 3_000_000, annualGrossCents: 4_830_000, assumptions: [], sources: [],
    contributions: { pensionCents: 0, unemploymentCents: 0, healthCents: 0, careCents: 0, totalCents: 1_000_000 },
    tax: { incomeTaxCents: 800_000, solidaritySurchargeCents: 30_000, totalCents: 830_000 },
  },
  rent: {
    matched: true, region: { slug: 'munich', nameEn: 'Munich' }, eurPerM2: '12.89',
    estimates: [{ rooms: 2, sizeM2: 60, monthlyColdRentEur: '773.40' }],
    referenceDate: '2022-05-15', note: null, source: { url: 'https://www.destatis.de/rents', title: 'Census 2022 rents' }, assumptions: [],
  },
};

const noop = { onSalary() {}, onCategory() {}, onOpenSettings() {}, onSave() {}, onOpenSaved() {} };

describe('accessibility (axe)', () => {
  // As in popup.html and saved.html, and on any job site.
  beforeEach(() => {
    document.documentElement.lang = 'en';
    document.title = 'Visa Planner';
  });
  afterEach(() => {
    document.body.replaceChildren();
  });

  const views: [string, BadgeView][] = [
    ['a full result', toBadgeView(result)],
    ['an ad without a salary', toBadgeView({ ...result, salaryUsedEur: null })],
    ['an API error', toBadgeView({ ok: false, error: 'No answer' })],
    ['an ad outside Germany', outsideGermanyView('France')],
    ['an unreadable ad', UNREADABLE_VIEW],
    ['a check in progress', loadingView({ location: 'Munich', hasSalary: true })],
  ];

  it.each(views)('the badge panel for %s has no violations', async (_name, view) => {
    // The page around the badge, as on a job site.
    document.body.innerHTML = '<main><h1>Job ad</h1></main>';
    const badge = mountBadge(noop);
    badge.update(view);
    const root = badge.host.shadowRoot!;
    (root.querySelector('button.badge') as HTMLButtonElement).click();
    root.querySelectorAll('details').forEach((d) => (d.open = true));
    expect(await violations()).toEqual([]);
  });

  describe('extension pages', () => {
    const area = (data: Record<string, unknown>) => ({ get: async () => data, set: async () => {} });
    const event = { addListener() {}, removeListener() {} };
    beforeEach(() => {
      vi.stubGlobal('chrome', {
        storage: { sync: area({}), local: area({ clientKey: 'k'.repeat(43) }), onChanged: event },
        permissions: { contains: async () => true, request: async () => true, onAdded: event, onRemoved: event },
        runtime: { getManifest: () => ({ host_permissions: [], content_scripts: [] }), openOptionsPage() {} },
      });
    });
    afterEach(() => vi.unstubAllGlobals());

    async function render(component: () => unknown) {
      document.body.innerHTML = '<div id="root"></div>';
      const root = createRoot(document.getElementById('root')!);
      await act(async () => root.render(createElement(component as () => null)));
      // Let the pages' loads settle.
      for (let i = 0; i < 5; i++) await act(async () => new Promise((r) => setTimeout(r, 0)));
      return root;
    }

    it('Settings has no violations', async () => {
      vi.stubGlobal('fetch', async () => new Response('{}'));
      const root = await render(App);
      expect(document.querySelector('h1')!.textContent).toBe('Visa Planner');
      expect(document.querySelector('form')).not.toBeNull();
      document.querySelectorAll('details').forEach((d) => (d.open = true));
      expect(await violations()).toEqual([]);
      root.unmount();
    });

    it('Saved jobs has no violations', async () => {
      const check = { checkedAt: '2026-12-20T10:00:00Z', trigger: 'SAVED' as const, summary: { evaluatedOn: '2026-12-20', routes: [{ route: 'DE_BLUE_CARD', status: 'ELIGIBLE' as const }], best: { route: 'DE_BLUE_CARD', status: 'ELIGIBLE' as const }, monthlyNetCents: 300_000, netPayProvisional: false, thresholds: [] } };
      const job: SavedJob = {
        id: '1', url: 'https://www.linkedin.com/jobs/view/1', site: 'linkedin', title: '.NET Developer', location: 'Berlin', annualSalaryEur: 60_000, isco08Code: '2512',
        profile: { qualification: 'degree', degreeWithinLastThreeYears: false, experienceYearsInLastFive: 3, itExperienceYearsInLastSeven: 3, age: 30, hasChildren: false },
        savedAt: '2026-12-20T10:00:00Z', latest: check, history: [check], unreadAlerts: 1,
        sourcesUnderReview: [{ title: 'Blue Card thresholds', url: 'https://www.make-it-in-germany.com/x', detectedAt: '2026-12-21' }],
      };
      const threshold = { code: 'DE_BLUE_CARD_STANDARD', amountCents: 5_070_000, validFrom: '2026-01-01', validTo: null, legalBasis: 'BAnz', sourceUrl: 'https://www.bundesanzeiger.de/x' };
      const data: SavedJobsResponse = { evaluatedOn: '2026-12-22', jobs: [job], thresholds: { inForce: [threshold], upcoming: [{ ...threshold, amountCents: 5_230_000, validFrom: '2027-01-01' }] } };
      const alerts = [{ id: 'a', createdAt: '2026-12-21T10:00:00Z', readAt: null, changes: [{ kind: 'ROUTE_STATUS', code: null, before: 'LIKELY', after: 'ELIGIBLE', message: 'EU Blue Card is now eligible.' }], job: { id: '1', title: '.NET Developer', url: job.url } }];
      vi.stubGlobal('fetch', async (url: string) => new Response(JSON.stringify(String(url).includes('alerts') ? alerts : data), { headers: { 'content-type': 'application/json' } }));
      const root = await render(SavedApp);
      expect(document.querySelector('.job')).not.toBeNull();
      document.querySelectorAll('details').forEach((d) => (d.open = true));
      expect(await violations()).toEqual([]);
      root.unmount();
    });

    it('Saved jobs while loading has no violations', async () => {
      vi.stubGlobal('fetch', () => new Promise(() => {}));
      const root = await render(SavedApp);
      expect(document.querySelector('.skeleton')).not.toBeNull();
      expect(await violations()).toEqual([]);
      root.unmount();
    });

    it('Saved jobs removes a job at once and puts it back if the API refuses', async () => {
      const check = { checkedAt: '2026-12-20T10:00:00Z', trigger: 'SAVED' as const, summary: { evaluatedOn: '2026-12-20', routes: [], best: null, monthlyNetCents: null, netPayProvisional: false, thresholds: [] } };
      const job = {
        id: '1', url: 'https://www.linkedin.com/jobs/view/1', site: 'linkedin', title: 'Dev', location: null, annualSalaryEur: 60_000, isco08Code: null,
        profile: DEFAULT_PROFILE, savedAt: check.checkedAt, latest: check, history: [check], unreadAlerts: 0, sourcesUnderReview: [],
      };
      const data = { evaluatedOn: '2026-12-22', jobs: [job], thresholds: { inForce: [], upcoming: [] } };
      let release: () => void = () => {};
      vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
        if (init?.method === 'DELETE') {
          await new Promise<void>((r) => (release = r));
          return new Response('{}', { status: 500 });
        }
        return new Response(JSON.stringify(String(url).includes('alerts') ? [] : data), { headers: { 'content-type': 'application/json' } });
      });
      const root = await render(SavedApp);
      const button = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.startsWith('Remove'))!;
      await act(async () => button.click());
      expect(document.querySelector('.job')).toBeNull();
      await act(async () => release());
      for (let i = 0; i < 5; i++) await act(async () => new Promise((r) => setTimeout(r, 0)));
      expect(document.querySelector('.job')).not.toBeNull();
      expect(document.querySelector('[role="status"].sr-only')!.textContent).toMatch(/^Dev not removed/);
      root.unmount();
    });
  });
});
