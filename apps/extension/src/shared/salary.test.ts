import { parseAmount, parseSalaryText } from './salary';

describe('parseAmount', () => {
  it.each([
    ['60,000', 60_000],
    ['60.000', 60_000],
    ['4.500,50', 4_500.5],
    ['4,500.50', 4_500.5],
    ['65k', 65_000],
    ['65 K', 65_000],
    ['1.234.567', 1_234_567],
    ['52,5', 52.5],
    ['abc', null],
  ])('%s → %s', (raw, value) => {
    expect(parseAmount(raw)).toBe(value);
  });
});

describe('parseSalaryText', () => {
  it.each([
    ['€60,000/yr - €75,000/yr', 60_000, 75_000, 'year'],
    ['60.000 – 75.000 € brutto pro Jahr', 60_000, 75_000, 'year'],
    ['€4,500/mo', 54_000, 54_000, 'month'],
    ['5.000 € monatlich', 60_000, 60_000, 'month'],
    ['65K € p.a.', 65_000, 65_000, 'year'],
    ['EUR 55,000', 55_000, 55_000, 'year'],
    ['€30/hr', 62_400, 62_400, 'hour'],
  ])('%s', (text, min, max, period) => {
    expect(parseSalaryText(text)).toMatchObject({ annualMinEur: min, annualMaxEur: max, period });
  });

  it.each(['Competitive salary', '$120,000/yr', '€', '25 days of holiday, €'])('ignores %s', (text) => {
    expect(parseSalaryText(text)).toBeNull();
  });
});
