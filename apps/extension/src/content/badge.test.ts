// @vitest-environment jsdom
import { mountBadge } from './badge';
import { LOADING_VIEW, loadingView, outsideGermanyView, toBadgeView, UNREADABLE_VIEW } from './view';
import { DEFAULT_PROFILE, type CheckResult, type RouteResult, type TypicalPayResponse } from '../shared/types';

const result: CheckResult = {
  ok: true,
  profile: DEFAULT_PROFILE,
  isco: { code: '2512', label: 'Software developers' },
  iscoSource: 'title',
  salaryUsedEur: 62_000,
  salarySource: 'ad',
  adSalary: { annualMinEur: 62_000, annualMaxEur: 62_000 },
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
const suggestion: TypicalPayResponse = {
  region: { slug: 'munich', nameEn: 'Munich', kind: 'CITY' },
  occupation: { kldb: '43', label: 'IT occupations' },
  method: 'SCALED_OCCUPATION',
  estimate: true,
  monthlyMedianEur: '8119.14',
  annualEur: 97_400,
  basis: 'Estimate: the German median for IT occupations, adjusted to the overall pay level in Munich (our calculation).',
  referenceDate: '2025-12-31',
  validFrom: '2026-10-01',
  source: { url: 'https://statistik.arbeitsagentur.de/report.pdf', title: 'Entgeltstatistik 2025' },
  assumptions: [],
};
const noSalary: CheckResult = { ...result, salaryUsedEur: null, eligibility: null, netPay: null, salarySuggestion: suggestion };

describe('toBadgeView', () => {
  it('summarises the best route, net pay and rent', () => {
    const view = toBadgeView(result);
    expect(view).toMatchObject({ tone: 'amber', label: 'EU Blue Card: likely', detail: '€3,200 net/mo', needsSalary: false });
    expect(view.best).toMatchObject({ name: 'EU Blue Card', status: 'Likely' });
    expect(view.figures.map((f) => f.value)).toEqual(['€3,200 / month', '€773 / month']);
    expect(view.figures[1]?.detail).toBe('Munich census average, cold, 2022');
    expect(view.routes.map((r) => r.name)).toEqual(['Skilled worker']);
    expect(view.profile).toBe('Degree · 3 yrs work · 3 yrs IT · age 30');
  });

  it('labels an asking rent as such', () => {
    const asking = { ...result.rent!, measure: 'ASKING' as const, referenceDate: '2026-09-30' };
    expect(toBadgeView({ ...result, rent: asking }).figures[1]?.detail).toBe('Munich asking rent, cold, 2026');
  });

  it('says how far the salary is from the next threshold and lists each one', () => {
    const view = toBadgeView(short);
    expect(view.salary).toMatchObject({
      summary: '€2,400 short of the Blue Card',
      progress: '95% there',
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
    expect(view.salary).toMatchObject({ summary: 'Above every threshold', progress: null, tone: 'green' });
  });

  it('leaves the salary chart out when the API sends no thresholds', () => {
    expect(toBadgeView(result).salary).toBeNull();
  });

  it('splits the monthly gross into tax, social insurance, rent and what is left', () => {
    const view = toBadgeView(short);
    expect(view.breakdown?.total).toBe('€4,025 / month');
    expect(view.breakdown?.parts.map((p) => [p.label, p.amount])).toEqual([
      ['Tax', '€692'],
      ['Insurance', '€833'],
      ['Rent', '€773'],
      ['Left', '€1,727'],
    ]);
    expect(view.breakdown?.note).toBeNull();
  });

  it('caps the rent at the net pay and says so', () => {
    const rent = { ...short.rent!, estimates: [{ rooms: 2, sizeM2: 60, monthlyColdRentEur: '3000.00' }] };
    const view = toBadgeView({ ...short, rent });
    expect(view.breakdown?.parts.map((p) => p.label)).toEqual(['Tax', 'Insurance', 'Rent']);
    expect(view.breakdown?.note).toBe('Average rent here is more than the net pay.');
  });

  it('offers every job category and marks a correction by the user', () => {
    expect(toBadgeView(result).category).toMatchObject({ selected: '2512', corrected: false });
    const corrected = toBadgeView({ ...result, isco: null, iscoSource: 'user' });
    expect(corrected.category).toMatchObject({ selected: '', corrected: true });
    expect(corrected.category?.options.at(-1)).toEqual({ value: '', label: 'None of these' });
    expect(corrected.notes[0]).toMatch(/^No job category/);
    // A category that is set is shown by the picker, not repeated as a note.
    expect(toBadgeView(result).notes.some((n) => n.includes('category'))).toBe(false);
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

  it('offers typical pay for the region as a labelled suggestion', () => {
    const view = toBadgeView(noSalary);
    expect(view.salarySuggestion).toMatchObject({
      annualEur: 97_400,
      amount: '€97,400',
      label: 'Estimate for IT occupations in Munich',
      source: { url: 'https://statistik.arbeitsagentur.de/report.pdf' },
    });
    expect(view.salarySuggestion?.basis).toMatch(/our calculation\)\. Median gross pay of full-time employees, 2025, times 12\.$/);
    expect(toBadgeView({ ...noSalary, salarySuggestion: { ...suggestion, occupation: null, estimate: false, region: { slug: 'germany', nameEn: 'Germany', kind: 'COUNTRY' } } }).salarySuggestion?.label).toBe(
      'Median for all jobs in Germany',
    );
    expect(toBadgeView(result).salarySuggestion).toBeNull();
  });

  it('shows API errors', () => {
    const view = toBadgeView({ ok: false, error: 'boom' });
    expect(view).toMatchObject({ tone: 'grey', label: 'Visa Planner is offline', notes: [] });
    expect(view.error).toMatch(/^boom\. Is the API running/);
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
    expect(routes[0]!.querySelector('.basis')!.textContent).toBe('Section 18g(1) AufenthG');
    expect(root.querySelector('.panel')!.textContent).not.toContain('§');
    root.querySelector<HTMLButtonElement>('button[aria-label="Edit your profile in Settings"]')!.click();
    expect(opened).toBe(true);
    badge.remove();
  });

  it('says why there is no check for an ad outside Germany or one it cannot read', () => {
    const badge = mountBadge(noop);
    const root = badge.host.shadowRoot!;
    badge.update(outsideGermanyView('Lithuania'));
    expect(root.querySelector('button.badge')!.textContent).toBe('Germany only for now');
    expect(root.querySelector('.heading')!.textContent).toBe('This job is in Lithuania');
    expect(root.querySelector('.panel')!.textContent).toContain('Only German jobs are checked');
    expect(root.querySelector('.panel')!.textContent).not.toContain('Save');
    badge.update(UNREADABLE_VIEW);
    expect(root.querySelector('button.badge')!.textContent).toBe('Can’t read this job ad');
    expect(root.querySelector('.panel')!.textContent).toContain('Reload');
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

  describe('editing the salary', () => {
    const fromDescription: CheckResult = { ...short, salarySource: 'description', adSalary: { annualMinEur: 48_300, annualMaxEur: 60_000 } };

    it('says where the salary came from', () => {
      expect(toBadgeView(fromDescription).salaryUsed).toEqual({ annualEur: 48_300, amount: '€48,300 / yr', source: 'From description, low end', range: '€48,300–€60,000', ad: null });
      expect(toBadgeView(short).salaryUsed).toMatchObject({ source: null, ad: null });
      expect(toBadgeView({ ...short, salarySource: 'user', salaryUsedEur: 50_000, adSalary: { annualMinEur: 48_300, annualMaxEur: 48_300 } }).salaryUsed).toMatchObject({
        source: 'Yours',
        ad: { annualEur: 48_300, amount: '€48,300' },
      });
      expect(toBadgeView({ ...short, salarySource: 'user', adSalary: null }).salaryUsed).toMatchObject({ source: 'Yours', ad: null });
    });

    it('opens a field with the figure, rechecks with the new one, and cancels with Escape', () => {
      const typed: (number | null)[] = [];
      const badge = mountBadge({ ...noop, onSalary: (value) => typed.push(value) });
      badge.update(toBadgeView(fromDescription));
      const root = badge.host.shadowRoot!;
      root.querySelector<HTMLButtonElement>('.badge')!.click();
      expect(root.querySelector('.salary-used')!.textContent).toContain('€48,300 / yr');
      const edit = () => root.querySelector<HTMLButtonElement>('[aria-label="Edit salary"]')!;
      edit().click();
      const input = root.querySelector<HTMLInputElement>('.salary-edit input')!;
      expect(input.value).toBe('48300');
      expect(root.activeElement).toBe(input);
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(root.querySelector('.salary-edit')).toBeNull();
      expect(root.activeElement).toBe(edit());
      // The panel stays open: Escape only left the field.
      expect(root.querySelector<HTMLElement>('.panel')!.hidden).toBe(false);

      edit().click();
      root.querySelector<HTMLInputElement>('.salary-edit input')!.value = '58000';
      root.querySelector<HTMLFormElement>('.salary-edit')!.dispatchEvent(new Event('submit', { cancelable: true }));
      expect(typed).toEqual([58_000]);
      badge.remove();
    });

    it('accepts the usual ways of writing a salary and shows it before the recheck answers', () => {
      const typed: (number | null)[] = [];
      const badge = mountBadge({ ...noop, onSalary: (value) => typed.push(value) });
      badge.update(toBadgeView(fromDescription));
      const root = badge.host.shadowRoot!;
      root.querySelector<HTMLButtonElement>('[aria-label="Edit salary"]')!.click();
      const input = root.querySelector<HTMLInputElement>('.salary-edit input')!;
      const submit = () => root.querySelector<HTMLFormElement>('.salary-edit')!.dispatchEvent(new Event('submit', { cancelable: true }));
      input.value = 'lots';
      submit();
      expect(typed).toEqual([]);
      expect(input.getAttribute('aria-invalid')).toBe('true');
      input.value = '€58.000';
      input.dispatchEvent(new Event('input'));
      expect(input.hasAttribute('aria-invalid')).toBe(false);
      submit();
      expect(typed).toEqual([58_000]);
      expect(root.querySelector('.salary-used')!.textContent).toContain('€58,000 / yr');
      expect(root.querySelector('.salary-used')!.textContent).toContain('Yours');
      badge.remove();
    });

    it('offers the ad’s figure back after the user typed one', () => {
      const typed: (number | null)[] = [];
      const badge = mountBadge({ ...noop, onSalary: (value) => typed.push(value) });
      badge.update(toBadgeView({ ...short, salarySource: 'user', salaryUsedEur: 50_000, adSalary: { annualMinEur: 48_300, annualMaxEur: 48_300 } }));
      badge.host.shadowRoot!.querySelector<HTMLButtonElement>('[aria-label="Use the ad\'s salary, €48,300"]')!.click();
      expect(typed).toEqual([null]);
      badge.remove();
    });

    it('shows the salary line without a threshold chart too', () => {
      const badge = mountBadge(noop);
      badge.update(toBadgeView(result));
      expect(badge.host.shadowRoot!.querySelector('.salary-used')!.textContent).toContain('€62,000 / yr');
      badge.remove();
    });
  });

  it('passes a typed salary back', () => {
    let typed: number | null = 0;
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
    expect(root.querySelector('.gap')!.textContent).toBe('€2,400 short of the Blue Card, 95% there');
    expect(root.querySelectorAll('.scale-tick')).toHaveLength(2);
    expect(root.querySelectorAll('.scale-tick[data-met]')).toHaveLength(1);
    expect(root.querySelector('.scale-value')!.textContent).toBe('€48.3k');
    expect(root.querySelectorAll('.bar-part')).toHaveLength(4);
    expect(Array.from(root.querySelectorAll('.legend tr')).map((r) => r.textContent)).toContain('Left€1,72743%');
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

  describe('salary suggestion', () => {
    const mount = (onSalary: (value: number) => void = () => {}) => {
      const badge = mountBadge({ ...noop, onSalary });
      badge.update(toBadgeView(noSalary));
      const root = badge.host.shadowRoot!;
      return { badge, root, input: root.querySelector('input') as HTMLInputElement };
    };
    const tab = (input: HTMLInputElement, init: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true, ...init });
      input.dispatchEvent(event);
      return event.defaultPrevented;
    };

    it('shows the typical pay with its source, linked to the field', () => {
      const { badge, root, input } = mount();
      expect(input.placeholder).toBe('€97,400 typical');
      const hint = root.getElementById(input.getAttribute('aria-describedby')!)!;
      expect(hint.textContent).toBe('Estimate for IT occupations in Munich. Tab fills it. Source');
      expect(hint.querySelector('a')!.getAttribute('href')).toBe('https://statistik.arbeitsagentur.de/report.pdf');
      badge.remove();
    });

    it('fills an empty field on the first Tab only, without checking', () => {
      let checked = 0;
      const { badge, root, input } = mount(() => checked++);
      expect(tab(input)).toBe(true);
      expect(input.value).toBe('97400');
      expect(root.querySelector('[role="status"]')!.textContent).toBe('Filled in €97,400. Not checked yet.');
      expect(root.querySelectorAll('[role="status"]')).toHaveLength(1);
      expect(tab(input)).toBe(false); // the next Tab leaves the field
      expect(checked).toBe(0);
      badge.remove();
    });

    it('leaves Tab alone when the field has a value or with Shift', () => {
      const { badge, input } = mount();
      expect(tab(input, { shiftKey: true })).toBe(false);
      input.value = '60000';
      expect(tab(input)).toBe(false);
      expect(input.value).toBe('60000');
      badge.remove();
    });

    it('checks with the suggestion from its button', () => {
      let checked = 0;
      const { badge, root, input } = mount((value) => (checked = value));
      (Array.from(root.querySelectorAll('button')).find((b) => b.textContent === 'Use €97,400') as HTMLButtonElement).click();
      expect(checked).toBe(97_400);
      expect(input.value).toBe('97400');
      badge.remove();
    });

    it('keeps the plain field without a suggestion', () => {
      const badge = mountBadge(noop);
      badge.update(toBadgeView({ ...noSalary, salarySuggestion: null }));
      const input = badge.host.shadowRoot!.querySelector('input') as HTMLInputElement;
      expect(input.placeholder).toBe('e.g. 60000');
      expect(tab(input)).toBe(false);
      badge.remove();
    });
  });

  it('saves the job and keeps the saved state across a recheck', () => {
    let saves = 0;
    let opened = false;
    const badge = mountBadge({ ...noop, onSave: () => saves++, onOpenSaved: () => (opened = true) });
    badge.update(toBadgeView(result));
    const root = badge.host.shadowRoot!;
    const find = (text: string) => Array.from(root.querySelectorAll('button')).find((b) => b.textContent === text) as HTMLButtonElement;
    find('Save').click();
    expect(saves).toBe(1);
    badge.setSave({ kind: 'saved' });
    badge.update(toBadgeView(result));
    expect(root.querySelector('.saved-mark')!.textContent).toBe('Saved, alerts on');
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

  it('shows the shape of the result and the lookups running while the first check runs', () => {
    const badge = mountBadge(noop);
    badge.update(loadingView({ location: 'Munich', hasSalary: true }));
    const root = open(badge);
    expect(root.querySelectorAll('.bone').length).toBeGreaterThan(0);
    expect(Array.from(root.querySelectorAll('.work li'), (li) => li.textContent)).toEqual(['Visa routes and salary thresholds', 'Net pay after tax', 'Rent in Munich']);
    expect(loadingView({ location: null, hasSalary: false }).loading).toEqual(['Typical pay', 'Rent']);
    badge.remove();
  });

  it('keeps the last result on screen, dimmed, while a recheck runs', () => {
    const badge = mountBadge(noop);
    badge.update(toBadgeView(short));
    const root = open(badge);
    badge.setBusy();
    expect(root.querySelector('.panel')!.getAttribute('aria-busy')).toBe('true');
    expect(root.querySelector('.gap')).not.toBeNull();
    badge.update(toBadgeView(short));
    expect(root.querySelector('.panel')!.hasAttribute('aria-busy')).toBe(false);
    badge.remove();
  });

  it('folds the sources away under a count', () => {
    const badge = mountBadge(noop);
    badge.update(toBadgeView(result));
    const sources = open(badge).querySelector<HTMLDetailsElement>('details.sources')!;
    expect(sources.open).toBe(false);
    expect(sources.querySelector('summary')!.textContent).toMatch(/^Sources \(\d+\)$/);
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

  it('moves focus from the save button to Saved jobs once saved', () => {
    const badge = mountBadge(noop);
    badge.update(toBadgeView(result));
    const root = open(badge);
    const find = (text: string) => Array.from(root.querySelectorAll('button')).find((b) => b.textContent === text) as HTMLButtonElement;
    find('Save').focus();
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
