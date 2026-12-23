import { guessIsco, ISCO_OPTIONS, iscoOption, normaliseTitle } from './isco';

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
    // Names with punctuation that a plain word boundary can't see.
    ['.NET Developer', '2512'],
    ['Senior .NET Developer (m/w/d)', '2512'],
    ['C# Developer', '2512'],
    ['C++ Embedded Engineer', '2512'],
    ['Node.js Developer', '2512'],
    ['Senior Softwareentwickler C# / .NET (m/w/d)', '2512'],
    // Common English and German developer titles.
    ['Software Engineer', '2512'],
    ['Fullstack Engineer', '2512'],
    ['Junior Full-stack Developer', '2512'],
    ['PHP Developer', '2512'],
    ['Angular Developer', '2512'],
    ['Machine Learning Engineer', '2512'],
    ['Tech Lead', '2512'],
    ['Team Lead Software Development', '2512'],
    ['Fullstack-Entwickler (d/m/w)', '2512'],
    ['Java-Entwickler*in', '2512'],
    ['Anwendungsentwickler (m/w/d)', '2512'],
    ['Fachinformatiker Anwendungsentwicklung', '2512'],
    ['Werkstudent Softwareentwicklung', '2512'],
    ['Entwickler (m/w/d)', '2512'],
    ['Frontend-Entwickler (w/m/d)', '2513'],
    ['Webentwickler', '2513'],
    ['Software Architect', '2511'],
    ['IT-Consultant', '2511'],
    ['Data Scientist', '2511'],
    ['Test Automation Engineer', '2519'],
  ])('%s → %s', (title, code) => {
    expect(guessIsco(title)?.code).toBe(code);
  });

  it.each([
    'Marketing Manager',
    'Sales Representative',
    'Nurse',
    'Engineer',
    'Mechanical Engineer',
    'Sales Engineer',
    'Business Developer',
    'Personalentwickler (m/w/d)',
    'Produktentwickler Maschinenbau',
    'Bauingenieur',
  ])('returns null for %s', (title) => {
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

describe('normaliseTitle', () => {
  it('drops gender tags and spells out .NET, C#, C++ and Node.js', () => {
    expect(normaliseTitle('Senior .NET / C# Developer (m/w/d)')).toBe('senior dotnet / csharp developer');
    expect(normaliseTitle('C++ Engineer (all genders)')).toBe('cplusplus engineer');
    expect(normaliseTitle('Node.js Developer (f/m/x)')).toBe('nodejs developer');
  });

  it('leaves ".net" inside a domain name alone', () => {
    expect(normaliseTitle('Developer at example.net')).toBe('developer at example.net');
  });
});
