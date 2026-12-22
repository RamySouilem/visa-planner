import { guessIsco } from './isco';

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
