import { matchRegion, normalizePlace } from './match-region.js';

const regions = [
  { slug: 'munich', name: 'München', nameEn: 'Munich' },
  { slug: 'frankfurt', name: 'Frankfurt am Main', nameEn: 'Frankfurt' },
  { slug: 'berlin', name: 'Berlin', nameEn: 'Berlin' },
];

describe('normalizePlace', () => {
  it('spells out umlauts and collapses spaces', () => {
    expect(normalizePlace('  München  ')).toBe('muenchen');
    expect(normalizePlace('Düsseldorf')).toBe('duesseldorf');
  });
});

describe('matchRegion', () => {
  it.each([
    ['München', 'munich'],
    ['Muenchen', 'munich'],
    ['Munich, Bavaria, Germany', 'munich'],
    ['Frankfurt am Main, Hessen', 'frankfurt'],
    ['Frankfurt', 'frankfurt'],
    ['Berlin (Hybrid)', 'berlin'],
    ['berlin', 'berlin'],
  ])('%s → %s', (location, slug) => {
    expect(matchRegion(location, regions)?.slug).toBe(slug);
  });

  it.each(['Frankfurt (Oder)', 'Köln', '', 'Remote'])('does not match %s', (location) => {
    expect(matchRegion(location, regions)).toBeNull();
  });
});
