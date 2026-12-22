export type SalaryPeriod = 'year' | 'month' | 'hour';

export interface ParsedSalary {
  /** Annual gross in euros, lower end of the range (used for eligibility, the cautious choice). */
  annualMinEur: number;
  /** Annual gross in euros, upper end; equals the minimum for a single figure. */
  annualMaxEur: number;
  period: SalaryPeriod;
  /** Hours per year used to annualise an hourly rate; our assumption, shown to the user. */
  assumedHoursPerYear?: number;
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
  if (/(\/\s*(h|hr|hour|std)\b|per hour|pro stunde|stündlich|hourly)/.test(t)) return 'hour';
  if (/(\/\s*(mo|mon|month|monat)\b|per month|pro monat|monatlich|monthly|mtl\.?)/.test(t)) return 'month';
  if (/(\/\s*(yr|year|jahr|a)\b|per year|pro jahr|jährlich|annual|yearly|p\.\s?a\.)/.test(t)) return 'year';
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
