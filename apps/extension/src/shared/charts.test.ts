// @vitest-environment jsdom
import { salaryScale, scaleRange, segmentedBar, shortEuro } from './charts';

describe('charts', () => {
  it('writes short euro amounts', () => {
    expect([shortEuro(45_630), shortEuro(50_700), shortEuro(101_400), shortEuro(48_000)]).toEqual(['€45.6k', '€50.7k', '€101k', '€48k']);
  });

  it('pads the scale around the salary and thresholds', () => {
    const range = scaleRange([48_300, 45_630, 50_700]);
    expect(range).toMatchObject({ min: 40_000, max: 55_000 });
    expect(range.at(47_500)).toBe(50);
  });

  it('drops a tick label that would collide with the one before', () => {
    // 45,630 and 45,934.20 sit about 2% apart on this scale.
    const scale = salaryScale(48_300, [
      { label: 'Practical experience route', amountEur: 45_630, met: true },
      { label: 'EU Blue Card, with agency approval', amountEur: 45_934.2, met: true },
      { label: 'EU Blue Card without agency approval', amountEur: 50_700, met: false },
    ]);
    expect(scale.querySelectorAll('.scale-tick')).toHaveLength(3);
    expect(Array.from(scale.querySelectorAll('.scale-label')).map((l) => l.textContent)).toEqual(['€45.6k', '€50.7k']);
    expect(scale.getAttribute('aria-label')).toContain('EU Blue Card without agency approval €50.7k');
  });

  it('sizes each part by its value and leaves out empty ones', () => {
    const bar = segmentedBar(
      [
        { label: 'Tax', value: 1, amount: '€1' },
        { label: 'Nothing', value: 0, amount: '€0' },
        { label: 'Net', value: 3, amount: '€3' },
      ],
      'Pay',
    );
    const parts = Array.from(bar.querySelectorAll<HTMLElement>('.bar-part'));
    expect(parts.map((p) => [p.dataset.slot, p.style.flex])).toEqual([
      ['1', '1 1 0px'],
      ['2', '3 1 0px'],
    ]);
    expect(Array.from(bar.querySelectorAll('tr')).map((r) => r.textContent)).toEqual(['Tax€125%', 'Net€375%']);
  });
});
