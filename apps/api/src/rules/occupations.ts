/**
 * ISCO-08 groups named in § 18g Abs. 1 Satz 2 Nr. 1 AufenthG (shortage occupations for the
 * reduced Blue Card threshold). Source: https://www.gesetze-im-internet.de/aufenthg_2004/__18g.html
 */
export const BLUE_CARD_SHORTAGE_GROUPS = [
  '132',
  '133',
  '134',
  '21',
  '221',
  '222',
  '225',
  '226',
  '23',
  '25',
] as const;

/** ISCO-08 groups for the Blue Card without a degree, § 18g Abs. 2 AufenthG. */
export const BLUE_CARD_IT_GROUPS = ['133', '25'] as const;

/**
 * Occupations we treat as "information and communication technology" for § 6 Abs. 1 Satz 3
 * BeschV. The regulation does not list ISCO codes; this mapping (ICT service managers 133, ICT
 * professionals 25, ICT technicians 35) is our interpretation and is shown to users as such.
 */
export const ICT_GROUPS = ['133', '25', '35'] as const;

const ISCO_CODE = /^\d{1,4}$/;

export function isValidIscoCode(code: string): boolean {
  return ISCO_CODE.test(code);
}

/** True when the ISCO code belongs to any of the given groups (prefix match). */
export function inGroups(isco08Code: string, groups: readonly string[]): boolean {
  return groups.some((group) => isco08Code.startsWith(group));
}
