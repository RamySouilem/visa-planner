/**
 * Country detection for job ads, so an ad outside Germany gets "Germany only for now" instead of
 * a German result for a city the rules don't cover. Names come from the browser's own region
 * list (Intl.DisplayNames), not a hand-kept table.
 */

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
// Region codes that are not countries: the EU, the eurozone, the UN, "outlying Oceania",
// private-use codes and "unknown region".
const NOT_COUNTRIES = new Set(['EU', 'EZ', 'UN', 'QO', 'XA', 'XB', 'ZZ']);
const OTHER_NAMES: Record<string, string> = { deutschland: 'DE', 'united states of america': 'US', usa: 'US', uk: 'GB' };

const englishNames = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });

let byName: Map<string, string> | null = null;
function codesByName(): Map<string, string> {
  if (byName) return byName;
  byName = new Map(Object.entries(OTHER_NAMES));
  for (const a of LETTERS) {
    for (const b of LETTERS) {
      const code = a + b;
      if (NOT_COUNTRIES.has(code)) continue;
      const name = englishNames.of(code);
      if (name) byName.set(name.toLowerCase(), code);
    }
  }
  return byName;
}

/** The English name of an ISO 3166-1 alpha-2 code, e.g. "LT" → "Lithuania". */
export function countryName(code: string): string {
  return englishNames.of(code) ?? code;
}

/** Normalises a schema.org addressCountry ("DE", "Germany", { name: "DE" }) to a two-letter code. */
export function countryCode(value: unknown): string | null {
  const text = typeof value === 'string' ? value : typeof value === 'object' && value && 'name' in value ? (value as { name: unknown }).name : null;
  if (typeof text !== 'string' || !text.trim()) return null;
  const trimmed = text.trim();
  if (/^[A-Za-z]{2}$/.test(trimmed)) {
    const code = trimmed.toUpperCase();
    return englishNames.of(code) && !NOT_COUNTRIES.has(code) ? code : null;
  }
  return codesByName().get(trimmed.toLowerCase()) ?? null;
}

/**
 * The country named at the end of a location line such as "Vilnius, Vilniaus, Lithuania" or
 * "Berlin, Germany (Hybrid) · 2 days ago". Null when the line names no country, like
 * "Zürich Metropolitan Area": then nothing is known and the ad is checked as usual.
 */
export function countryFromLocation(location: string | null): string | null {
  if (!location) return null;
  const line = location.split('·')[0].replace(/\([^)]*\)/g, ' ');
  const parts = line.split(',').map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const last = parts.at(-1);
  if (!last) return null;
  return codesByName().get(last.toLowerCase()) ?? null;
}
