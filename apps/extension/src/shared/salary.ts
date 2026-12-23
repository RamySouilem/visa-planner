export type SalaryPeriod = 'year' | 'month' | 'hour';

export interface ParsedSalary {
  /** Annual gross in euros, lower end of the range (used for eligibility, the cautious choice). */
  annualMinEur: number;
  /** Annual gross in euros, upper end; equals the minimum for a single figure. */
  annualMaxEur: number;
  period: SalaryPeriod;
  /** Hours per year used to annualise an hourly rate; our assumption, shown to the user. */
  assumedHoursPerYear?: number;
  /** Set when the figure was read from the ad's description rather than its salary field. */
  fromDescription?: true;
}

const HOURS_PER_YEAR = 40 * 52;

/**
 * Parses an amount written the English or the German way: "60,000", "60.000", "4.500,50",
 * "4,500.50", "65k". Returns null when the text is not a number.
 */
export function parseAmount(raw: string): number | null {
  let text = raw.replace(/[\s\u00a0\u202f]/g, '').toLowerCase();
  let factor = 1;
  if (text.endsWith('k')) {
    factor = 1000;
    text = text.slice(0, -1);
  }
  if (!/^\d[\d.,]*$/.test(text)) return null;

  const lastDot = text.lastIndexOf('.');
  const lastComma = text.lastIndexOf(',');
  let normalized: string;
  if (lastDot >= 0 && lastComma >= 0) {
    // Both separators: the last one is the decimal separator.
    const decimal = lastDot > lastComma ? '.' : ',';
    const thousands = decimal === '.' ? ',' : '.';
    normalized = text.split(thousands).join('').replace(decimal, '.');
  } else {
    const sep = lastDot >= 0 ? '.' : lastComma >= 0 ? ',' : null;
    if (sep === null) {
      normalized = text;
    } else {
      const groups = text.split(sep);
      const thousandsGrouping = groups.length > 1 && groups.slice(1).every((g) => g.length === 3);
      normalized = thousandsGrouping ? groups.join('') : groups.join('.');
    }
  }
  const value = Number(normalized) * factor;
  return Number.isFinite(value) ? value : null;
}

function detectPeriod(text: string): SalaryPeriod | null {
  const t = text.toLowerCase();
  if (/(\/\s*(h|hr|hour|std)\b|(per|an|pro) (hour|stunde)|stündlich|hourly)/.test(t)) return 'hour';
  if (/(\/\s*(mo|mon|month|monat)\b|(per|a|pro|im) (month|monat)|monatlich|monthly|mtl\.?)/.test(t)) return 'month';
  if (/(\/\s*(yr|year|jahr|a)\b|(per|a|pro|im) (year|jahr)|per annum|jährlich|annual|yearly|p\.\s?a\.)/.test(t)) return 'year';
  return null;
}

/**
 * Finds a euro salary in free text such as "€60,000/yr - €75,000/yr" or
 * "60.000 – 75.000 € brutto pro Jahr". Amounts without a period are treated as annual when they
 * are at least 10,000, monthly when between 1,000 and 10,000, and ignored otherwise.
 */
export function parseSalaryText(text: string): ParsedSalary | null {
  if (!/€|eur\b|euro/i.test(text)) return null;
  const numberPattern = /\d[\d.,\s\u00a0\u202f]*\d(?:\s?[kK])?|\d(?:\s?[kK])?/g;
  const amounts = (text.match(numberPattern) ?? [])
    .map((m) => parseAmount(m))
    .filter((n): n is number => n !== null && n > 0);
  if (amounts.length === 0) return null;

  const min = Math.min(...amounts.slice(0, 2));
  const max = Math.max(...amounts.slice(0, 2));
  let period = detectPeriod(text);
  if (period === null) {
    if (min >= 10_000) period = 'year';
    else if (min >= 1_000) period = 'month';
    else return null;
  }
  return annualise(min, max, period);
}

export function annualise(min: number, max: number, period: SalaryPeriod): ParsedSalary {
  const factor = period === 'year' ? 1 : period === 'month' ? 12 : HOURS_PER_YEAR;
  const round = (n: number) => Math.round(n * factor * 100) / 100;
  return {
    annualMinEur: round(min),
    annualMaxEur: round(max),
    period,
    ...(period === 'hour' ? { assumedHoursPerYear: HOURS_PER_YEAR } : {}),
  };
}

// Reading a salary out of an ad's description. The description also mentions other sums (the
// company's revenue or funding, a bonus, a learning budget), so a figure counts only when the
// nearest money word around it is about pay, and the yearly amount is plausible for a salary.

const AMOUNT = String.raw`\d{1,3}(?:[.,\s\u00a0\u202f]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?`;
const K = String.raw`(?:\s?[kK](?![a-zA-Zäöüß]))?`;
const CURRENCY = String.raw`(?:€|\beur(?:o|os)?\b)`;
const ONE = String.raw`(${CURRENCY}\s?)?(${AMOUNT}${K})(\s?${CURRENCY})?`;
const RANGE = String.raw`\s*(?:-|–|—|bis|to|and|und)\s*`;
const EXPRESSION = new RegExp(`${ONE}(?:${RANGE}${ONE})?`, 'gi');

/** Words for pay. Matched anywhere in a word, so "Jahresgehalt" and "Bruttogehalt" count. */
const PAY_WORDS = /gehalt|gehält|vergütung|verguetung|entgelt|verdienst|einkommen|lohn|brutto|salary|salaries|compensation|remuneration|\bpay\b|\bpaid\b|wage|\bgross\b|\bbase\b|\bote\b|package|paket|spanne|\brange\b/gi;
/** Sums in an ad that are not the salary. */
const OTHER_WORDS =
  /umsatz|revenue|turnover|funding|finanzierung|raised|invest|series [a-e]\b|valuation|bewertung|budget|bonus|prämie|praemie|zuschuss|allowance|stipend|relocation|umzug|signing|referral|empfehlung|jobrad|ticket|rabatt|discount|voucher|gutschein|weiterbildung|training|learning|equipment|ausstattung|kosten|\bcosts?\b|price|preis|\bfees?\b|gebühr|\barr\b|\bmrr\b|kunden|customers|förderung|grant|sachbezug|meal|lunch|essen|gym|fitness|sport|vermögenswirksam|pension|altersvorsorge|retirement|equity|aktien|shares|esop|options|versicherung|insurance|miete|\brent\b/gi;
/** "€20M", "5 Mio. €": company-sized sums. */
const SCALE_AFTER = /^\s?(?:m\b|mio|mill|mrd|milliard|billion|bn\b)/i;
/** "up to €80k" says only the top of the range; the low end is what the rules need. */
const UPPER_ONLY = /(?:up to|bis zu|bis|max(?:imal|imum)?\.?)\s*$/i;

const BEFORE = 80;
const AFTER = 30;

/** Distance from the amount to the nearest word of a kind, or Infinity. */
function nearest(words: RegExp, before: string, after: string): number {
  let best = Infinity;
  for (const m of before.matchAll(words)) best = Math.min(best, before.length - (m.index + m[0].length));
  for (const m of after.matchAll(words)) best = Math.min(best, m.index);
  return best;
}

function periodAround(before: string, expression: string, after: string): SalaryPeriod | null {
  const stated = detectPeriod(`${expression} ${after}`);
  if (stated) return stated;
  // Only the words just before the amount: "Monatsgehalt", "Stundenlohn".
  const b = before.slice(-30).toLowerCase();
  if (/stunde|hourly|per hour/.test(b)) return 'hour';
  if (/monat|month/.test(b)) return 'month';
  if (/jahr|annual|year/.test(b)) return 'year';
  return null;
}

/** A yearly figure in this band can be a salary; anything outside is something else or a typo. */
const PLAUSIBLE_ANNUAL_EUR = { min: 12_000, max: 500_000 };

/**
 * Finds the salary in an ad's description, such as "Gehalt: 60.000 – 75.000 € brutto/Jahr",
 * "base salary of €65k" or "25 € pro Stunde". Returns the first figure that reads as pay, or
 * null when there is none.
 */
export function findSalaryInDescription(text: string): ParsedSalary | null {
  for (const line of text.split(/\n+/)) {
    for (const match of line.matchAll(EXPRESSION)) {
      const [expression, cur1, raw1, cur2, cur3, raw2, cur4] = match;
      if (!cur1 && !cur2 && !cur3 && !cur4) continue;
      const start = match.index;
      const end = start + expression.length;
      const before = line.slice(Math.max(0, start - BEFORE), start);
      const after = line.slice(end, end + AFTER);
      if (SCALE_AFTER.test(after)) continue;
      if (!raw2 && UPPER_ONLY.test(before)) continue;

      const pay = nearest(PAY_WORDS, before, after);
      const other = nearest(OTHER_WORDS, before, after);
      const period = periodAround(before, expression, after);
      if (other !== Infinity && other <= pay) continue;
      if (pay === Infinity && period === null) continue;

      const first = parseAmount(raw1!);
      const second = raw2 ? parseAmount(raw2) : null;
      if (first === null || first <= 0) continue;
      // "65–80k": the k on the upper end applies to both.
      let min = first;
      let max = second ?? first;
      if (second !== null && second >= 1000 && first < 1000 && second / 1000 >= first) min = first * 1000;
      if (max < min) [min, max] = [max, min];

      let p = period;
      if (p === null) p = min >= 10_000 ? 'year' : min >= 1_000 ? 'month' : null;
      if (p === null) continue;
      const salary = annualise(min, max, p);
      if (salary.annualMinEur < PLAUSIBLE_ANNUAL_EUR.min || salary.annualMaxEur > PLAUSIBLE_ANNUAL_EUR.max) continue;
      return { ...salary, fromDescription: true };
    }
  }
  return null;
}
