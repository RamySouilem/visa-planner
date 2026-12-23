import { countryCode, countryFromLocation, countryName } from './country';

describe('countryFromLocation', () => {
  it.each([
    ['Vilnius, Vilniaus, Lithuania', 'LT'],
    ['Berlin, Berlin, Germany', 'DE'],
    ['Germany', 'DE'],
    ['München, Bayern, Deutschland', 'DE'],
    ['Porto, Portugal (On-site)', 'PT'],
    ['Amsterdam, North Holland, Netherlands · 5 days ago · Over 100 applicants', 'NL'],
    ['Zürich, Switzerland (Remote)', 'CH'],
  ])('reads %s as %s', (location, code) => {
    expect(countryFromLocation(location)).toBe(code);
  });

  it.each([null, '', 'Zürich Metropolitan Area', 'Berlin', 'Remote', 'Vilnius (Hybrid)'])('finds no country in %s', (location) => {
    expect(countryFromLocation(location)).toBeNull();
  });
});

describe('countryCode', () => {
  it.each([
    ['DE', 'DE'],
    ['lt', 'LT'],
    ['Germany', 'DE'],
    [{ '@type': 'Country', name: 'DE' }, 'DE'],
  ])('normalises %j', (value, code) => {
    expect(countryCode(value)).toBe(code);
  });

  it.each([null, '', 'EU', 'Nowhere', 42])('ignores %j', (value) => {
    expect(countryCode(value)).toBeNull();
  });
});

it('names countries in English', () => {
  expect(countryName('LT')).toBe('Lithuania');
});
