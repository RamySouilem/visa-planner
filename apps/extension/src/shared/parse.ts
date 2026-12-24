/**
 * Forgiving readers for what people type (Postel's law): accept the usual ways of writing a
 * figure or an address, and hand the rest of the code one clean value.
 */

/**
 * An annual salary in euros from text such as "60000", "60,000", "60.000 €", "€ 60 000", "60k"
 * or "62,5k". A separator followed by exactly three digits groups thousands; any other is the
 * decimal mark. Returns null when the text is not one positive amount.
 */
export function parseSalary(text: string): number | null {
  const compact = text.trim().toLowerCase().replace(/eur(o|os)?|€|\s|\u00a0|\u202f|'/g, '').replace(/\/(yr|year|jahr|a)$/, '');
  const match = /^(\d+(?:[.,]\d+)*)(k)?$/.exec(compact);
  if (!match) return null;
  const [, digits, thousands] = match as unknown as [string, string, string | undefined];
  const groups = digits.split(/[.,]/);
  let value: number;
  if (groups.length === 1) {
    value = Number(digits);
  } else if (groups.slice(1).every((g) => g.length === 3) && !thousands) {
    value = Number(groups.join(''));
  } else if (groups.length === 2) {
    value = Number(`${groups[0]}.${groups[1]}`);
  } else {
    // Thousands groups with a decimal part, e.g. "60.000,50".
    const decimals = groups.pop() as string;
    if (!groups.slice(1).every((g) => g.length === 3)) return null;
    value = Number(`${groups.join('')}.${decimals}`);
  }
  if (thousands) value *= 1000;
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100) / 100;
}

/**
 * An API base address from what the user typed: "localhost:3000" gets http://, a bare host gets
 * https://, and a trailing slash is dropped. Returns null when it is not a web address.
 */
export function parseApiUrl(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(trimmed);
  const withScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `${local ? 'http' : 'https'}://${trimmed}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.href.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

/** A whole number from a number field, kept within its limits; the fallback when it is empty. */
export function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}
