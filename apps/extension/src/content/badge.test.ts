// @vitest-environment jsdom
import { mountBadge } from './badge';
import { toBadgeView } from './view';
import { DEFAULT_PROFILE, type CheckResult, type RouteResult } from '../shared/types';

const result: CheckResult = {
  ok: true,
  profile: DEFAULT_PROFILE,
  isco: { code: '2512', label: 'Software developers' },
  salaryUsedEur: 62_000,
  eligibility: {
    evaluatedOn: '2026-12-22',
    disclaimer: 'Not legal advice.',
    routes: [
      {
        route: 'DE_BLUE_CARD',
        legalBasis: '§ 18g Abs. 1 AufenthG',
        status: 'LIKELY',
        requiresAgencyApproval: false,
        reasons: [{ code: 'SALARY_OK', message: 'Salary meets the 50,700 € threshold.' }],
        thresholds: [{ code: 'DE_BLUE_CARD_STANDARD', amountCents: 5_070_000, legalBasis: 'BAnz AT 18.12.2025 B3', sourceUrl: 'https://www.bundesanzeiger.de/x' }],
      },
      { route: 'DE_SKILLED_WORKER', legalBasis: '§ 18b AufenthG', status: 'NOT_ELIGIBLE', requiresAgencyApproval: true, reasons: [], thresholds: [] },
    ],
  },
  netPay: { monthlyNetCents: 320_012, annualNetCents: 3_840_144, assumptions: [], sources: [{ code: 'X', value: '1', legalBasis: 'evil', sourceUrl: 'javascript:alert(1)' }] },
  rent: {
    matched: true,
    region: { slug: 'munich', nameEn: 'Munich' },
    eurPerM2: '12.89',
    estimates: [
      { rooms: 1, sizeM2: 40, monthlyColdRentEur: '515.60' },
      { rooms: 2, sizeM2: 60, monthlyColdRentEur: '773.40' },
    ],
    referenceDate: '2022-05-15',
    note: null,
    source: { url: 'https://www.destatis.de/rents', title: 'Census 2022 rents' },
    assumptions: [],
  },
};

describe('toBadgeView', () => {
  it('summarises the best route, net pay and rent', () => {
    const view = toBadgeView(result);
    expect(view).toMatchObject({ tone: 'amber', label: 'EU Blue Card: likely', detail: '€3,200 net/mo', needsSalary: false });
    expect(view.best).toMatchObject({ name: 'EU Blue Card', status: 'Likely' });
    expect(view.figures.map((f) => f.value)).toEqual(['€3,200 / month', '€773 / month']);
    expect(view.figures[1]?.detail).toBe('Munich average cold rent, census 2022');
    expect(view.routes.map((r) => r.name)).toEqual(['Skilled worker']);
    expect(view.profile).toBe('University degree, 3 years of work, 3 years in IT, age 30');
  });

  it('labels a provisional net pay as an estimate in the badge and the panel', () => {
    const note = 'Estimate on 2026 income tax and care insurance rules: the 2027 changes are not final yet.';
    const view = toBadgeView({ ...result, netPay: { ...result.netPay!, taxRulesYear: 2026, provisional: true, provisionalNote: note } });
    expect(view.detail).toBe('≈€3,200 net/mo (est.)');
    expect(view.figures[0]).toMatchObject({ label: 'Net pay (estimate)', value: '≈€3,200 / month' });
    expect(view.figures[0]?.detail).toContain(note);
  });

  it('puts the most favourable route first', () => {
    const [blueCard, skilled] = result.eligibility!.routes as [RouteResult, RouteResult];
    const view = toBadgeView({
      ...result,
      eligibility: { ...result.eligibility!, routes: [{ ...blueCard, status: 'NOT_ELIGIBLE' }, { ...skilled, status: 'ELIGIBLE' }] },
    });
    expect(view).toMatchObject({ tone: 'green', label: 'Skilled worker: eligible', best: { name: 'Skilled worker' } });
    expect(view.routes.map((r) => r.status)).toEqual(['Not eligible']);
  });

  it('says so when no route is open', () => {
    const routes = result.eligibility!.routes.map((r) => ({ ...r, status: 'NOT_ELIGIBLE' as const }));
    const view = toBadgeView({ ...result, eligibility: { ...result.eligibility!, routes } });
    expect(view).toMatchObject({ tone: 'red', label: 'No visa route found', best: null });
    expect(view.routes).toHaveLength(2);
  });

  it('asks for a salary when the ad has none', () => {
    const view = toBadgeView({ ...result, salaryUsedEur: null, eligibility: null, netPay: null });
    expect(view).toMatchObject({ tone: 'grey', label: 'Add a salary to check', needsSalary: true, best: null });
  });

  it('shows API errors', () => {
    const view = toBadgeView({ ok: false, error: 'boom' });
    expect(view).toMatchObject({ tone: 'grey', label: 'Visa Planner is offline', notes: [] });
    expect(view.error).toMatch(/^boom\. Check that the API is running/);
  });
});

describe('mountBadge', () => {
  const noop = { onSalary: () => {}, onOpenSettings: () => {}, onSave: () => {}, onOpenSaved: () => {} };

  it('renders in a shadow root, opens the panel and drops non-https links', () => {
    const badge = mountBadge(noop);
    badge.update(toBadgeView(result));
    const root = badge.host.shadowRoot!;
    const button = root.querySelector('button.badge') as HTMLButtonElement;
    const panel = root.querySelector('.panel') as HTMLElement;
    expect(button.textContent).toBe('EU Blue Card: likely€3,200 net/mo');
    expect(panel.hidden).toBe(true);
    button.click();
    expect(panel.hidden).toBe(false);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    const links = Array.from(root.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(links).toEqual(['https://www.bundesanzeiger.de/x', 'https://www.destatis.de/rents']);
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(panel.hidden).toBe(true);
    badge.remove();
  });

  it('folds the other routes and opens Settings from the profile line', () => {
    let opened = false;
    const badge = mountBadge({ ...noop, onOpenSettings: () => (opened = true) });
    badge.update(toBadgeView(result));
    const root = badge.host.shadowRoot!;
    const details = root.querySelector('details') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(details.querySelector('summary')!.textContent).toBe('Skilled workerNot eligible');
    (Array.from(root.querySelectorAll('button')).find((b) => b.textContent === 'Edit') as HTMLButtonElement).click();
    expect(opened).toBe(true);
    badge.remove();
  });

  it('follows the system theme until one is chosen', () => {
    const badge = mountBadge(noop);
    const wrap = badge.host.shadowRoot!.querySelector('.wrap') as HTMLElement;
    expect(wrap.dataset.theme).toBe('system');
    badge.setTheme('contrast');
    expect(wrap.dataset.theme).toBe('contrast');
    badge.remove();
  });

  it('shows a loading state until the first result', () => {
    const badge = mountBadge(noop);
    expect(badge.host.shadowRoot!.querySelector('button.badge')!.textContent).toBe('Checking this job…');
    badge.remove();
  });

  it('passes a typed salary back', () => {
    let typed = 0;
    const badge = mountBadge({ ...noop, onSalary: (value) => (typed = value) });
    badge.update(toBadgeView({ ...result, salaryUsedEur: null, eligibility: null, netPay: null }));
    const root = badge.host.shadowRoot!;
    (root.querySelector('input') as HTMLInputElement).value = '51000';
    (root.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
    expect(typed).toBe(51_000);
    badge.remove();
  });

  it('saves the job and keeps the saved state across a recheck', () => {
    let saves = 0;
    let opened = false;
    const badge = mountBadge({ ...noop, onSave: () => saves++, onOpenSaved: () => (opened = true) });
    badge.update(toBadgeView(result));
    const root = badge.host.shadowRoot!;
    const find = (text: string) => Array.from(root.querySelectorAll('button')).find((b) => b.textContent === text) as HTMLButtonElement;
    find('Save job').click();
    expect(saves).toBe(1);
    badge.setSave({ kind: 'saving' });
    expect(find('Saving…').disabled).toBe(true);
    badge.setSave({ kind: 'saved' });
    badge.update(toBadgeView(result));
    expect(root.querySelector('.saved-mark')!.textContent).toBe('✓ Saved');
    find('Saved jobs').click();
    expect(opened).toBe(true);
    badge.setSave({ kind: 'error', message: 'Not saved: No answer from http://localhost:3000' });
    expect(find('Try again')).toBeTruthy();
    badge.remove();
  });

  it('offers no save without a salary', () => {
    const badge = mountBadge(noop);
    badge.update(toBadgeView({ ...result, salaryUsedEur: null, eligibility: null, netPay: null }));
    expect(Array.from(badge.host.shadowRoot!.querySelectorAll('button')).some((b) => b.textContent === 'Save job')).toBe(false);
    badge.remove();
  });
});
