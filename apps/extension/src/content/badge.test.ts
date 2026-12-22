// @vitest-environment jsdom
import { mountBadge } from './badge';
import { toBadgeView } from './view';
import type { CheckResult } from '../shared/types';

const result: CheckResult = {
  ok: true,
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
    expect(view).toMatchObject({ tone: 'amber', headline: 'Visa route likely', needsSalary: false });
    expect(view.netPerMonth).toMatch(/3,200/);
    expect(view.rentLine).toMatch(/^Munich: about €773 cold rent for 60 m² \(census 2022\)$/);
    expect(view.routes.map((r) => r.name)).toEqual(['EU Blue Card', 'Skilled worker']);
  });

  it('asks for a salary when the ad has none', () => {
    const view = toBadgeView({ ...result, salaryUsedEur: null, eligibility: null, netPay: null });
    expect(view).toMatchObject({ tone: 'grey', headline: 'No salary in this ad', needsSalary: true });
  });

  it('shows API errors', () => {
    expect(toBadgeView({ ok: false, error: 'boom' })).toMatchObject({ tone: 'grey', notes: ['boom', expect.any(String)] });
  });
});

describe('mountBadge', () => {
  it('renders in a shadow root, opens the panel and drops non-https links', () => {
    const badge = mountBadge(() => {});
    badge.update(toBadgeView(result));
    const root = badge.host.shadowRoot!;
    const button = root.querySelector('button.badge') as HTMLButtonElement;
    expect(button.textContent).toMatch(/^Visa route likely · €3,200 net \/ month$/);
    expect((root.querySelector('.panel') as HTMLElement).hidden).toBe(true);
    button.click();
    expect((root.querySelector('.panel') as HTMLElement).hidden).toBe(false);
    const links = Array.from(root.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(links).toEqual(['https://www.bundesanzeiger.de/x', 'https://www.destatis.de/rents']);
    badge.remove();
  });

  it('passes a typed salary back', () => {
    let typed = 0;
    const badge = mountBadge((value) => (typed = value));
    badge.update(toBadgeView({ ...result, salaryUsedEur: null, eligibility: null, netPay: null }));
    const root = badge.host.shadowRoot!;
    (root.querySelector('input') as HTMLInputElement).value = '51000';
    (root.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
    expect(typed).toBe(51_000);
    badge.remove();
  });
});
