import { findPayRegion, occupationForIsco, typicalPay, type PayFigure, type PayRegion } from './typical-pay.js';

const regions: PayRegion[] = [
  { slug: 'germany', name: 'Deutschland', nameEn: 'Germany', kind: 'COUNTRY', parentSlug: null },
  { slug: 'bavaria', name: 'Bayern', nameEn: 'Bavaria', kind: 'STATE', parentSlug: null },
  { slug: 'baden-wuerttemberg', name: 'Baden-Württemberg', nameEn: 'Baden-Württemberg', kind: 'STATE', parentSlug: null },
  { slug: 'munich', name: 'München', nameEn: 'Munich', kind: 'CITY', parentSlug: 'bavaria' },
  { slug: 'heidelberg', name: 'Heidelberg', nameEn: 'Heidelberg', kind: 'CITY', parentSlug: 'baden-wuerttemberg' },
  { slug: 'potsdam', name: 'Potsdam', nameEn: 'Potsdam', kind: 'CITY', parentSlug: 'brandenburg' },
];

// Figures from the BA report, in cents.
const figures: PayFigure[] = [
  { regionSlug: 'germany', occupation: '43', medianCents: 611_400 },
  { regionSlug: 'germany', occupation: 'ALL', medianCents: 421_700 },
  { regionSlug: 'bavaria', occupation: 'ALL', medianCents: 436_300 },
  { regionSlug: 'baden-wuerttemberg', occupation: 'ALL', medianCents: 454_600 },
  { regionSlug: 'munich', occupation: 'ALL', medianCents: 560_000 },
];

describe('occupationForIsco', () => {
  it('maps ICT groups to KldB 43 and nothing else', () => {
    expect(occupationForIsco('2512')?.kldb).toBe('43');
    expect(occupationForIsco('1330')?.kldb).toBe('43');
    expect(occupationForIsco('3512')?.kldb).toBe('43');
    expect(occupationForIsco('2211')).toBeNull();
    expect(occupationForIsco(null)).toBeNull();
  });
});

describe('findPayRegion', () => {
  it('prefers the city, then the state named later in the location', () => {
    expect(findPayRegion('Munich, Bavaria, Germany', regions)?.slug).toBe('munich');
    expect(findPayRegion('Augsburg, Bayern, Deutschland', regions)?.slug).toBe('bavaria');
    expect(findPayRegion('Germany (Remote)', regions)?.slug).toBe('germany');
    expect(findPayRegion('Vienna, Austria', regions)).toBeNull();
  });
});

describe('typicalPay', () => {
  it('uses the national IT median for a remote job in Germany', () => {
    const pay = typicalPay('Germany (Remote)', '2512', regions, figures)!;
    expect(pay).toMatchObject({ method: 'NATIONAL_OCCUPATION', monthlyCents: 611_400, annualEur: 73_400 });
    expect(pay.region.slug).toBe('germany');
  });

  it('scales the national IT median by the city pay level', () => {
    const pay = typicalPay('Munich, Bavaria, Germany', '2512', regions, figures)!;
    // 6,114 × 5,600 / 4,217 = 8,119.14 a month
    expect(pay).toMatchObject({ method: 'SCALED_OCCUPATION', monthlyCents: 811_914, annualEur: 97_400 });
    expect(pay.basis).toMatch(/^Estimate: .* Munich \(our calculation\)\.$/);
  });

  it('falls back from a city without figures to its state, then to Germany', () => {
    expect(typicalPay('Heidelberg', '2512', regions, figures)!.region.slug).toBe('baden-wuerttemberg');
    expect(typicalPay('Potsdam', '2512', regions, figures)!.region.slug).toBe('germany');
    expect(typicalPay(null, '2512', regions, figures)!.region.slug).toBe('germany');
  });

  it('gives the overall median when the occupation is unknown', () => {
    const pay = typicalPay('München', null, regions, figures)!;
    expect(pay).toMatchObject({ method: 'REGION_ALL', monthlyCents: 560_000, annualEur: 67_200, occupation: null });
    expect(pay.basis).toContain('all full-time jobs in Munich');
  });

  it('uses a regional occupation figure when one is loaded', () => {
    const pay = typicalPay('Munich', '2512', regions, [...figures, { regionSlug: 'munich', occupation: '43', medianCents: 700_000 }])!;
    expect(pay).toMatchObject({ method: 'REGION_OCCUPATION', annualEur: 84_000 });
  });

  it('returns nothing without a national figure', () => {
    expect(typicalPay('Munich', '2512', regions, [])).toBeNull();
  });
});
