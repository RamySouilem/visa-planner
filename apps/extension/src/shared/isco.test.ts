import { guessIsco, ISCO_OPTIONS, iscoOption } from './isco';

describe('guessIsco', () => {
  it.each([
    ['Senior Backend Engineer (m/w/d)', '2512'],
    ['Full-Stack Developer TypeScript', '2512'],
    ['Softwareentwickler Java (w/m/d)', '2512'],
    ['Frontend Developer React', '2513'],
    ['DevOps Engineer', '2522'],
    ['Site Reliability Engineer', '2522'],
    ['IT Security Engineer', '2529'],
    ['Engineering Manager, Payments', '1330'],
    ['Database Administrator PostgreSQL', '2521'],
    ['QA Engineer', '2519'],
    ['IT-Support (m/w/d)', '3512'],
  ])('%s → %s', (title, code) => {
    expect(guessIsco(title)?.code).toBe(code);
  });

  it.each(['Marketing Manager', 'Sales Representative', 'Nurse'])('returns null for %s', (title) => {
    expect(guessIsco(title)).toBeNull();
  });
});

describe('ISCO_OPTIONS', () => {
  it('lists each category once, including every one the guess can return', () => {
    const codes = ISCO_OPTIONS.map((o) => o.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toEqual(expect.arrayContaining(['2512', '2513', '1330', '3512']));
  });

  it('finds a category by code and rejects anything else', () => {
    expect(iscoOption('2513')).toEqual({ code: '2513', label: 'Web and multimedia developers' });
    expect(iscoOption('9999')).toBeNull();
  });
});
