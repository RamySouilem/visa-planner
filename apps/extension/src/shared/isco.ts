/**
 * Best-effort mapping from a job ad title to an ISCO-08 unit group. Our own mapping, shown to the
 * user as a guess. Group titles: ILO ISCO-08 (https://profiles.ihe.net/PCC/ODH/CodeSystem-ISCO08.html).
 */
export interface IscoGuess {
  code: string;
  label: string;
}

// Order matters: the first match wins, so more specific phrases come first.
const RULES: { pattern: RegExp; code: string; label: string }[] = [
  { pattern: /\b(cto|head of (engineering|it|technology)|engineering manager|it[- ]manager|it[- ]leiter|vp of engineering)\b/, code: '1330', label: 'ICT service managers' },
  { pattern: /\b(database administrator|dba|datenbankadministrator)\b/, code: '2521', label: 'Database designers and administrators' },
  { pattern: /\b(network engineer|netzwerk(administrator|techniker|ingenieur))\b/, code: '2523', label: 'Computer network professionals' },
  { pattern: /\b(security engineer|cyber ?security|penetration tester|it[- ]security|informationssicherheit)\b/, code: '2529', label: 'Database and network professionals n.e.c.' },
  { pattern: /\b(devops|site reliability|sre|cloud engineer|platform engineer|system ?administrator|sysadmin|systemadministrator)\b/, code: '2522', label: 'Systems administrators' },
  { pattern: /\b(front[- ]?end|web developer|webentwickler|ui developer)\b/, code: '2513', label: 'Web and multimedia developers' },
  { pattern: /\b(qa engineer|test engineer|software tester|softwaretester|test automation)\b/, code: '2519', label: 'Software and applications developers and analysts n.e.c.' },
  { pattern: /\b(systems analyst|it[- ]analyst|systemanalytiker)\b/, code: '2511', label: 'Systems analysts' },
  {
    pattern: /\b(software|back[- ]?end|full[- ]?stack|mobile|ios|android|java|python|\.net|typescript|node(\.js)?|react|golang|rust)\b.*\b(engineer|developer|entwickler|programmer|programmierer)\b|\b(softwareentwickler|software engineer|software developer|programmer|programmierer|data engineer)\b/,
    code: '2512',
    label: 'Software developers',
  },
  { pattern: /\b(it[- ]support|helpdesk|service desk|it[- ]supporter)\b/, code: '3512', label: 'ICT user support technicians' },
];

export function guessIsco(jobTitle: string): IscoGuess | null {
  const title = jobTitle.toLowerCase().replace(/\(m\/w\/d\)|\(w\/m\/d\)|\(f\/m\/d\)|\(all genders?\)/g, ' ');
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
