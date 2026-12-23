import { overridesFor, withOverrides } from './overrides';

const A = 'https://www.linkedin.com/jobs/view/1/';
const B = 'https://www.linkedin.com/jobs/view/2/';

describe('overridesFor', () => {
  it('returns the salary and category entered for an ad', () => {
    expect(overridesFor({ [A]: { salaryOverrideEur: 60_000, iscoOverride: '2512', at: 1 } }, A)).toEqual({ salaryOverrideEur: 60_000, iscoOverride: '2512' });
  });

  it('keeps "none of these" apart from no choice', () => {
    expect(overridesFor({ [A]: { iscoOverride: null, at: 1 } }, A)).toEqual({ iscoOverride: null });
    expect(overridesFor({ [A]: { salaryOverrideEur: 50_000, at: 1 } }, A)).toEqual({ salaryOverrideEur: 50_000 });
  });

  it('ignores other ads, missing storage and malformed values', () => {
    expect(overridesFor({ [B]: { salaryOverrideEur: 1, at: 1 } }, A)).toEqual({});
    expect(overridesFor(undefined, A)).toEqual({});
    expect(overridesFor({ [A]: 'junk' }, A)).toEqual({});
    expect(overridesFor({ [A]: { salaryOverrideEur: -5, iscoOverride: 'x' } }, A)).toEqual({});
  });
});

describe('withOverrides', () => {
  it('adds or replaces one ad and leaves the others', () => {
    const all = withOverrides({ [B]: { salaryOverrideEur: 40_000, at: 1 } }, A, { iscoOverride: '2513' }, 5);
    expect(all).toEqual({ [B]: { salaryOverrideEur: 40_000, at: 1 }, [A]: { iscoOverride: '2513', at: 5 } });
    expect(withOverrides(all, A, { iscoOverride: '2513', salaryOverrideEur: 55_000 }, 6)[A]).toEqual({ iscoOverride: '2513', salaryOverrideEur: 55_000, at: 6 });
  });

  it('removes an ad when nothing is left to remember', () => {
    expect(withOverrides({ [A]: { salaryOverrideEur: 1, at: 1 } }, A, {}, 2)).toEqual({});
  });

  it('drops the oldest ads beyond the limit', () => {
    const all = { x: { salaryOverrideEur: 1, at: 1 }, y: { salaryOverrideEur: 2, at: 3 } };
    expect(Object.keys(withOverrides(all, A, { salaryOverrideEur: 3 }, 4, 2)).sort()).toEqual([A, 'y'].sort());
  });
});
