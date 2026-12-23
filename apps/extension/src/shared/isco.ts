/**
 * Best-effort mapping from a job ad title to an ISCO-08 unit group. Our own mapping, shown to the
 * user as a guess they can correct. Group titles: ILO ISCO-08
 * (https://profiles.ihe.net/PCC/ODH/CodeSystem-ISCO08.html).
 */
export interface IscoGuess {
  code: string;
  label: string;
}

/** Languages and stacks that, before "developer" or "engineer", make an ad a software job. */
const STACK =
  'software|back[- ]?end|full[- ]?stack|mobile|ios|android|app|java|javascript|js|typescript|ts|python|dotnet|csharp|cplusplus|c|golang|go|rust|php|ruby|rails|kotlin|swift|scala|elixir|perl|node|nodejs|react|angular|vue|vuejs|flutter|sap|abap|salesforce|unity|unreal|game|games|embedded|firmware|blockchain|ai|ml|machine learning|data|integration|api|cloud native|delphi|cobol';
const ROLE = 'engineer|developer|entwickler(in)?|programmer|programmierer(in)?';

// Order matters: the first match wins, so more specific phrases come first.
const RULES: { pattern: RegExp; code: string; label: string }[] = [
  {
    pattern: /\b(cto|head of (engineering|it|technology|software|development)|engineering manager|director of engineering|it[- ]manager|it[- ]leiter(in)?|leiter(in)? (it|softwareentwicklung|entwicklung)|vp (of )?engineering)\b/,
    code: '1330',
    label: 'ICT service managers',
  },
  { pattern: /\b(database administrator|dba|datenbankadministrator(in)?)\b/, code: '2521', label: 'Database designers and administrators' },
  { pattern: /\b(network engineer|netzwerk(administrator|techniker|ingenieur)(in)?)\b/, code: '2523', label: 'Computer network professionals' },
  {
    pattern: /\b(security engineer|security analyst|cyber ?security|penetration tester|pentester|it[- ]security|informationssicherheit|it[- ]sicherheit)\b/,
    code: '2529',
    label: 'Database and network professionals n.e.c.',
  },
  {
    pattern: /\b(devops|site reliability|sre|cloud engineer|platform engineer|infrastructure engineer|system ?administrator|sysadmin|systemadministrator(in)?)\b/,
    code: '2522',
    label: 'Systems administrators',
  },
  { pattern: /\b(front[- ]?end|web ?developer|web[- ]?entwickler(in)?|ui developer)\b/, code: '2513', label: 'Web and multimedia developers' },
  { pattern: /\b(qa|quality assurance|test|testing|software tester|softwaretester(in)?|test automation)\b.*\b(engineer|analyst|manager|entwickler|specialist)\b|\b(software ?tester|testautomatisierer)\b/, code: '2519', label: 'Software and applications developers and analysts n.e.c.' },
  {
    pattern: /\b(systems analyst|it[- ]analyst|systemanalytiker(in)?|data scientist|(software|solutions?|cloud|enterprise|it|systems?) architect|it[- ]architekt(in)?|softwarearchitekt(in)?|it[- ]consultant|it[- ]berater(in)?)\b/,
    code: '2511',
    label: 'Systems analysts',
  },
  {
    pattern: new RegExp(
      `\\b(${STACK})\\b.*\\b(${ROLE})\\b|\\b(softwareentwickler(in)?|softwareentwicklung|software ?engineering|anwendungsentwickler(in)?|anwendungsentwicklung|applikationsentwickler(in)?|informatiker(in)?|tech(nical)? lead|lead (developer|engineer)|software development|developer|entwickler(in)?|programmer|programmierer(in)?)\\b`,
    ),
    code: '2512',
    label: 'Software developers',
  },
  { pattern: /\b(it[- ]support|helpdesk|service desk|it[- ]supporter(in)?)\b/, code: '3512', label: 'ICT user support technicians' },
];

/**
 * Titles that say "developer" or "engineer" but are not ICT jobs. Checked before the rules, so
 * the catch-all "developer" in the software rule does not claim them.
 */
const NOT_ICT =
  /\b(business develop\w*|sales|vertrieb\w*|real estate|property|immobilien\w*|personalentwickl\w*|produktentwickl\w*|geschäftsentwickl\w*|organisationsentwickl\w*|mechanical|maschinenbau\w*|elektro\w*|civil|bau\w*|chemical|chemie\w*|process engineer|verfahrenstechnik\w*|sound engineer|field engineer|sales engineer)\b/;

/**
 * Lower case, without gender tags such as "(m/w/d)", and with names that \b can't see as one word
 * spelled out: ".NET" → "dotnet", "C#" → "csharp", "C++" → "cplusplus", "Node.js" → "nodejs".
 */
export function normaliseTitle(jobTitle: string): string {
  return jobTitle
    .toLowerCase()
    .replace(/\((?:\s*[mwfdx]\s*[/|,]\s*)+[mwfdx]\s*\)|\(all genders?\)|\(gn\)|\*/g, ' ')
    .replace(/(^|[^a-z0-9])\.net\b/g, '$1 dotnet')
    .replace(/\bc#/g, 'csharp')
    .replace(/\bc\+\+/g, 'cplusplus')
    .replace(/\b(node|vue|next|nuxt|react)\.js\b/g, '$1js')
    .replace(/\s+/g, ' ')
    .trim();
}

export function guessIsco(jobTitle: string): IscoGuess | null {
  const title = normaliseTitle(jobTitle);
  if (NOT_ICT.test(title)) return null;
  for (const rule of RULES) {
    if (rule.pattern.test(title)) {
      return { code: rule.code, label: rule.label };
    }
  }
  return null;
}

/** The categories the user can pick from when the title was misread, one per ISCO code. */
export const ISCO_OPTIONS: IscoGuess[] = RULES.filter((rule, i) => RULES.findIndex((r) => r.code === rule.code) === i).map(
  ({ code, label }) => ({ code, label }),
);

/** The category for a code from ISCO_OPTIONS, or null for anything else. */
export function iscoOption(code: string): IscoGuess | null {
  return ISCO_OPTIONS.find((option) => option.code === code) ?? null;
}
