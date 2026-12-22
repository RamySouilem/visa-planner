export interface RegionName {
  slug: string;
  name: string;
  nameEn: string;
}

/** Lowercase, German umlauts spelled out, other accents removed, spaces collapsed. */
export function normalizePlace(value: string): string {
  return value
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Finds a region for a location string as job sites show it, e.g. "München, Bayern, Deutschland"
 * or "Berlin (Hybrid)". Only exact name matches count: "Frankfurt (Oder)" must not match
 * Frankfurt am Main.
 */
export function matchRegion<T extends RegionName>(location: string, regions: T[]): T | null {
  const first = location.split(/[,;/|]/)[0] ?? '';
  const candidates = new Set([
    normalizePlace(first),
    normalizePlace(first.replace(/\((remote|hybrid|on-?site|vor ort)\)/gi, '')),
  ]);
  for (const region of regions) {
    const names = [region.slug, region.name, region.nameEn].map(normalizePlace);
    if (names.some((n) => candidates.has(n))) {
      return region;
    }
  }
  return null;
}
