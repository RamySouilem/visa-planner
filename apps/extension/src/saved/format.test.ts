import type { ChartThreshold } from '../shared/saved';
import { salaryAxis, shortEuro, thresholdLines } from './format';

const t = (code: string, amountCents: number, validFrom: string): ChartThreshold => ({
  code,
  amountCents,
  validFrom,
  validTo: null,
  legalBasis: '§ 18g AufenthG',
  sourceUrl: 'https://www.gesetze-im-internet.de/aufenthg_2004/__18g.html',
});

describe('salaryAxis', () => {
  it('pads the data to 5,000 EUR steps and maps values to percent', () => {
    const axis = salaryAxis([45_934, 47_000, 62_000]);
    expect([axis.min, axis.max]).toEqual([40_000, 70_000]);
    expect(axis.at(55_000)).toBe(50);
    expect(axis.ticks).toEqual([40_000, 45_000, 50_000, 55_000, 60_000, 65_000, 70_000]);
  });

  it('never has an empty range', () => {
    const axis = salaryAxis([50_000]);
    expect(axis.max).toBeGreaterThan(axis.min);
  });
});

describe('thresholdLines', () => {
  it('puts close labels on separate rows and marks upcoming values', () => {
    const axis = salaryAxis([40_000, 70_000]);
    const lines = thresholdLines(
      {
        inForce: [t('DE_BLUE_CARD_STANDARD', 5_070_000, '2026-01-01'), t('DE_BLUE_CARD_REDUCED', 4_593_420, '2026-01-01')],
        upcoming: [t('DE_BLUE_CARD_STANDARD', 5_310_000, '2027-01-01')],
      },
      axis.at,
    );
    expect(lines.map((l) => [l.label, l.labelRow])).toEqual([
      ['Blue Card, reduced €45.9k', 0],
      ['Blue Card €50.7k', 1],
      ['Blue Card €53.1k from 1 Jan 2027', 2],
    ]);
    expect(lines[2]!.upcoming).toBe(true);
  });
});

describe('shortEuro', () => {
  it('rounds to one decimal below 100k', () => {
    expect([shortEuro(50_700), shortEuro(101_400)]).toEqual(['€50.7k', '€101k']);
  });
});
