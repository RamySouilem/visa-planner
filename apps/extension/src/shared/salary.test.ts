import { findSalaryInDescription, parseAmount, parseSalaryText } from './salary';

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

describe('findSalaryInDescription', () => {
  it.each([
    ['Gehalt: 60.000 – 75.000 € brutto/Jahr', 60_000, 75_000, 'year'],
    ['Wir bieten ein Jahresgehalt zwischen 58.000 und 70.000 EUR.', 58_000, 70_000, 'year'],
    ['The base salary is €65k plus equity.', 65_000, 65_000, 'year'],
    ['Salary range: €65–80k depending on experience', 65_000, 80_000, 'year'],
    ['Compensation: 70,000 - 85,000 EUR per year', 70_000, 85_000, 'year'],
    ['Vergütung: 4.500 € brutto monatlich', 54_000, 54_000, 'month'],
    ['Monatsgehalt ab 5.200 €', 62_400, 62_400, 'month'],
    ['Stundenlohn 28 € pro Stunde', 58_240, 58_240, 'hour'],
    ['We pay €35/hour for freelancers', 72_800, 72_800, 'hour'],
    ['Das Bruttojahresgehalt beträgt 62.000 €.', 62_000, 62_000, 'year'],
    ['€55,000 – €65,000 a year', 55_000, 65_000, 'year'],
  ])('%s', (text, min, max, period) => {
    expect(findSalaryInDescription(text)).toMatchObject({ annualMinEur: min, annualMaxEur: max, period, fromDescription: true });
  });

  it.each([
    'Wir haben 2025 einen Umsatz von 120 Mio. € erzielt.',
    'We raised €20M in our Series B and our revenue is €45,000,000.',
    'Annual bonus of up to €10,000 on top.',
    'Ein Weiterbildungsbudget von 1.500 € pro Jahr',
    '€1,000 relocation allowance and a €49 Deutschlandticket',
    'Competitive salary and 30 days of holiday',
    'Salary up to €90k',
    'Our customers save €60,000 a year with our product.',
    'Salary: $120,000 per year',
    'Hardware budget of €2,500 for your setup',
  ])('ignores %s', (text) => {
    expect(findSalaryInDescription(text)).toBeNull();
  });

  it('takes the salary, not the sums around it', () => {
    const text = [
      'Founded in 2015, we grew to €30M ARR and 200 people.',
      'What we offer:',
      '- 30 days of holiday and a €1,200 learning budget',
      '- Gehalt: 62.000 – 74.000 € brutto/Jahr plus Bonus',
    ].join('\n');
    expect(findSalaryInDescription(text)).toMatchObject({ annualMinEur: 62_000, annualMaxEur: 74_000 });
  });
});
