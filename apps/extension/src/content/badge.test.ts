// @vitest-environment jsdom
import { mountBadge } from './badge';
import { LOADING_VIEW, outsideGermanyView, toBadgeView, UNREADABLE_VIEW } from './view';
import { DEFAULT_PROFILE, type CheckResult, type RouteResult } from '../shared/types';

const result: CheckResult = {
  ok: true,
  profile: DEFAULT_PROFILE,
  isco: { code: '2512', label: 'Software developers' },
  iscoSource: 'title',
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

const milestone = (code: string, label: string, amountCents: number, salaryCents: number) => ({
  code,
  route: 'DE_BLUE_CARD',
  label,
  amountCents,
  met: salaryCents >= amountCents,
  gapCents: Math.max(0, amountCents - salaryCents),
  legalBasis: 'x',
  sourceUrl: 'https://www.gesetze-im-internet.de/x',
});

/** 48,300 EUR: above the practical-experience threshold, 2,400 short of the Blue Card. */
const short: CheckResult = {
  ...result,
  salaryUsedEur: 48_300,
  eligibility: {
    ...result.eligibility!,
    salary: {
      annualSalaryCents: 4_830_000,
      milestones: [
        milestone('DE_BESCHV_6_EXPERIENCE', 'Practical experience route', 4_563_000, 4_830_000),
        milestone('DE_BLUE_CARD_STANDARD', 'EU Blue Card', 5_070_000, 4_830_000),
      ],
      next: milestone('DE_BLUE_CARD_STANDARD', 'EU Blue Card', 5_070_000, 4_830_000),
    },
  },
  netPay: {
    ...result.netPay!,
    annualGrossCents: 4_830_000,
    annualNetCents: 3_000_000,
    contributions: { pensionCents: 0, unemploymentCents: 0, healthCents: 0, careCents: 0, totalCents: 1_000_000 },
    tax: { incomeTaxCents: 800_000, solidaritySurchargeCents: 30_000, totalCents: 830_000 },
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

  it('says how far the salary is from the next threshold and lists each one', () => {
    const view = toBadgeView(short);
    expect(view.salary).toMatchObject({
      summary: '€2,400 short of the Blue Card',
      tone: 'amber',
      salaryEur: 48_300,
    });
    expect(view.salary?.rows).toEqual([
      { label: 'Practical experience route', amount: '€45,630', status: 'Met', met: true },
      { label: 'EU Blue Card', amount: '€50,700', status: '€2,400 short', met: false },
    ]);
  });

  it('says so when every threshold is met', () => {
    const salary = { ...short.eligibility!.salary!, next: null, milestones: [milestone('DE_BLUE_CARD_STANDARD', 'EU Blue Card', 5_070_000, 6_000_000)] };
    const view = toBadgeView({ ...short, eligibility: { ...short.eligibility!, salary } });
    expect(view.salary).toMatchObject({ summary: 'Above every salary threshold for you', tone: 'green' });
  });

  it('leaves the salary chart out when the API sends no thresholds', () => {
    expect(toBadgeView(result).salary).toBeNull();
  });

  it('splits the monthly gross into tax, social insurance, rent and what is left', () => {
    const view = toBadgeView(short);
    expect(view.breakdown?.total).toBe('€4,025 gross / month');
    expect(view.breakdown?.parts.map((p) => [p.label, p.amount])).toEqual([
      ['Income tax', '€692'],
      ['Social insurance', '€833'],
      ['Rent (cold)', '€773'],
      ['Left after rent', '€1,727'],
    ]);
    expect(view.breakdown?.note).toBeNull();
  });

  it('caps the rent at the net pay and says so', () => {
    const rent = { ...short.rent!, estimates: [{ rooms: 2, sizeM2: 60, monthlyColdRentEur: '3000.00' }] };
    const view = toBadgeView({ ...short, rent });
    expect(view.breakdown?.parts.map((p) => p.label)).toEqual(['Income tax', 'Social insurance', 'Rent (cold)']);
    expect(view.breakdown?.note).toBe('The average rent here is more than the net pay.');
  });

  it('offers every job category and marks a correction by the user', () => {
    expect(toBadgeView(result).category).toMatchObject({ selected: '2512', corrected: false });
    const corrected = toBadgeView({ ...result, isco: null, iscoSource: 'user' });
    expect(corrected.category).toMatchObject({ selected: '', corrected: true });
    expect(corrected.category?.options.at(-1)).toEqual({ value: '', label: 'None of these' });
    expect(corrected.notes[0]).toMatch(/^You set the job category to none/);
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
  const noop = { onSalary: () => {}, onCategory: () => {}, onOpenSettings: () => {}, onSave: () => {}, onOpenSaved: () => {} };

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

  it('keeps the header short and folds every route, with its law in plain text', () => {
    let opened = false;
    const badge = mountBadge({ ...noop, onOpenSettings: () => (opened = true) });
    badge.update(toBadgeView(result));
    const root = badge.host.shadowRoot!;
    expect(root.querySelector('.heading')!.textContent).toBe('EU Blue CardLikely');
    // The brand line names the tool; its mark is decoration that screen readers skip.
    expect(root.querySelector('.brand')!.textContent).toBe('Visa Planner');
    expect(root.querySelector('.brand svg')!.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('button.badge svg')!.getAttribute('aria-hidden')).toBe('true');
    const routes = Array.from(root.querySelectorAll<HTMLDetailsElement>('.routes details'));
    expect(routes.every((d) => !d.open)).toBe(true);
    expect(routes.map((d) => d.querySelector('summary')!.textContent)).toEqual(['EU Blue CardLikely', 'Skilled workerNot eligible']);
    expect(routes[0]!.querySelector('.basis')!.textContent).toBe('Legal basis: Section 18g(1) AufenthG');
    expect(root.querySelector('.panel')!.textContent).not.toContain('§');
    (Array.from(root.querySelectorAll('button')).find((b) => b.textContent === 'Edit') as HTMLButtonElement).click();
    expect(opened).toBe(true);
    badge.remove();
  });

  it('says why there is no check for an ad outside Germany or one it cannot read', () => {
    const badge = mountBadge(noop);
    const root = badge.host.shadowRoot!;
    badge.update(outsideGermanyView('Lithuania'));
    expect(root.querySelector('button.badge')!.textContent).toBe('Germany only for now');
    expect(root.querySelector('.heading')!.textContent).toBe('This job is in Lithuania');
    expect(root.querySelector('.panel')!.textContent).toContain('German visas, tax and rent only');
    expect(root.querySelector('.panel')!.textContent).not.toContain('Save job');
    badge.update(UNREADABLE_VIEW);
    expect(root.querySelector('button.badge')!.textContent).toBe('Can’t read this job ad');
    expect(root.querySelector('.panel')!.textContent).toContain('Reload the page');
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

  it('draws the salary scale and the pay breakdown with their numbers as text', () => {
    const badge = mountBadge(noop);
    badge.update(toBadgeView(short));
    const root = badge.host.shadowRoot!;
    expect(root.querySelector('.gap')!.textContent).toBe('€2,400 short of the Blue Card');
    expect(root.querySelectorAll('.scale-tick')).toHaveLength(2);
    expect(root.querySelectorAll('.scale-tick[data-met]')).toHaveLength(1);
    expect(root.querySelector('.scale-value')!.textContent).toBe('€48.3k');
    expect(root.querySelectorAll('.bar-part')).toHaveLength(4);
    expect(Array.from(root.querySelectorAll('.legend tr')).map((r) => r.textContent)).toContain('Left after rent€1,72743%');
    badge.remove();
  });

  it('passes a corrected job category back', () => {
    const picked: (string | null)[] = [];
    const badge = mountBadge({ ...noop, onCategory: (code) => picked.push(code) });
    badge.update(toBadgeView(result));
    const select = badge.host.shadowRoot!.querySelector('select') as HTMLSelectElement;
    expect(select.value).toBe('2512');
    select.value = '2513';
    select.dispatchEvent(new Event('change'));
    select.value = '';
    select.dispatchEvent(new Event('change'));
    expect(picked).toEqual(['2513', null]);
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
    expect(find('Saving…').getAttribute('aria-disabled')).toBe('true');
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

describe('badge accessibility', () => {
  const noop = { onSalary() {}, onCategory() {}, onOpenSettings() {}, onSave() {}, onOpenSaved() {} };
  const open = (badge: ReturnType<typeof mountBadge>) => {
    const root = badge.host.shadowRoot!;
    (root.querySelector('button.badge') as HTMLButtonElement).click();
    return root;
  };

  it('puts the badge before its panel, so Tab moves from the badge into the open panel', () => {
    const badge = mountBadge(noop);
    const root = open(badge);
    const wrap = root.querySelector('.wrap')!;
    expect(wrap.firstElementChild!.matches('button.badge')).toBe(true);
    expect(wrap.children[1]!.matches('.panel')).toBe(true);
    expect(root.querySelector('.panel')!.getAttribute('aria-labelledby')).toBe('panel-title');
    expect(root.querySelector('header')).toBeNull(); // a header inside the page's main would be a stray banner landmark
    badge.remove();
  });

  it('announces each result once, but not the loading state', () => {
    const badge = mountBadge(noop);
    const status = badge.host.shadowRoot!.querySelector('[role="status"]')!;
    expect(status.textContent).toBe('');
    badge.update(toBadgeView(result));
    expect(status.textContent).toBe('Visa Planner: EU Blue Card: likely, €3,200 net/mo');
    badge.setSave({ kind: 'saved' });
    expect(status.textContent).toBe('Job saved');
    badge.remove();
  });

  it('keeps focus on the same control and open sections open when the panel re-renders', () => {
    const badge = mountBadge(noop);
    badge.update(toBadgeView(short));
    const root = open(badge);
    root.querySelector<HTMLDetailsElement>('details.more')!.open = true;
    root.querySelector('select')!.focus();
    badge.update(toBadgeView(short));
    expect(root.activeElement).toBe(root.querySelector('select'));
    expect(root.querySelector<HTMLDetailsElement>('details.more')!.open).toBe(true);
    badge.remove();
  });

  it('parks focus on the panel title while a recheck runs, then returns it to the control', () => {
    const badge = mountBadge(noop);
    badge.update(toBadgeView(result));
    const root = open(badge);
    root.querySelector('select')!.focus();
    badge.update(LOADING_VIEW);
    expect(root.activeElement).toBe(root.querySelector('#panel-title'));
    badge.update(toBadgeView(result));
    expect(root.activeElement).toBe(root.querySelector('select'));
    badge.remove();
  });

  it('keeps focus on the save button while it saves and moves it to Saved jobs after', () => {
    const badge = mountBadge(noop);
    badge.update(toBadgeView(result));
    const root = open(badge);
    const find = (text: string) => Array.from(root.querySelectorAll('button')).find((b) => b.textContent === text) as HTMLButtonElement;
    find('Save job').focus();
    badge.setSave({ kind: 'saving' });
    expect(root.activeElement).toBe(find('Saving…'));
    badge.setSave({ kind: 'saved' });
    expect(root.activeElement).toBe(find('Saved jobs'));
    badge.remove();
  });

  it('sits higher on sites with a bottom bar', () => {
    const badge = mountBadge(noop, document, { bottomPx: 64 });
    expect(badge.host.shadowRoot!.querySelector<HTMLElement>('.wrap')!.style.getPropertyValue('--bottom')).toBe('64px');
    badge.remove();
  });
});
