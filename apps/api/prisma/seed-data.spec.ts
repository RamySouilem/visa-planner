import { contributionRates, payStats, regions, rentStats, sources, thresholds } from './seed-data.js';

const cents = (amount: string) => Math.round(Number(amount) * 100);
const amountOf = (code: string, validFrom: string) => {
  const row = thresholds.find((t) => t.code === code && t.validFrom === validFrom);
  if (!row) throw new Error(`missing ${code} from ${validFrom}`);
  return cents(row.amountEur);
};

describe('seed data', () => {
  it('gives every threshold a known source, a legal basis and a valid-from date', () => {
    const keys = new Set(sources.map((s) => s.key));
    for (const t of thresholds) {
      expect(keys.has(t.sourceKey), `${t.code} source`).toBe(true);
      expect(t.legalBasis.length, `${t.code} legal basis`).toBeGreaterThan(0);
      expect(t.validFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(t.amountEur).toMatch(/^\d+\.\d{2}$/);
    }
  });

  it('uses https URLs on official German government domains', () => {
    for (const s of sources) {
      const host = new URL(s.url).hostname;
      expect(s.url.startsWith('https://')).toBe(true);
      expect([
        'www.gesetze-im-internet.de',
        'www.bundesanzeiger.de',
        'www.deutsche-rentenversicherung.de',
        'www.destatis.de',
        'www.recht.bund.de',
        'www.bundesgesundheitsministerium.de',
        'statistik.arbeitsagentur.de',
      ]).toContain(host);
    }
  });

  it('gives every contribution rate a known source and a valid-from date', () => {
    const keys = new Set(sources.map((s) => s.key));
    for (const r of contributionRates) {
      expect(keys.has(r.sourceKey), `${r.code} source`).toBe(true);
      expect(r.legalBasis.length).toBeGreaterThan(0);
      expect(r.validFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number(r.ratePercent)).toBeGreaterThan(0);
    }
  });

  it('gives every rent figure a known region and source, and a national fallback', () => {
    const keys = new Set(sources.map((s) => s.key));
    const slugs = new Set(regions.map((r) => r.slug));
    for (const r of rentStats) {
      expect(slugs.has(r.regionSlug), r.regionSlug).toBe(true);
      expect(keys.has(r.sourceKey)).toBe(true);
      expect(r.eurPerM2).toMatch(/^\d+\.\d{2}$/);
    }
    expect(rentStats.some((r) => r.regionSlug === 'germany')).toBe(true);
  });

  it('gives every pay figure a known region and source, and national fallbacks', () => {
    const keys = new Set(sources.map((s) => s.key));
    const slugs = new Set(regions.map((r) => r.slug));
    for (const p of payStats) {
      expect(slugs.has(p.regionSlug), p.regionSlug).toBe(true);
      expect(keys.has(p.sourceKey)).toBe(true);
      expect(p.validFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const amount of [p.lowerQuartileEur, p.medianEur, p.upperQuartileEur]) expect(amount ?? '0.00').toMatch(/^\d+\.\d{2}$/);
      expect(Number(p.lowerQuartileEur)).toBeLessThan(Number(p.medianEur));
      expect(Number(p.medianEur)).toBeLessThan(Number(p.upperQuartileEur));
    }
    expect(payStats.some((p) => p.regionSlug === 'germany' && p.occupation === 'ALL')).toBe(true);
    const keysSeen = payStats.map((p) => `${p.regionSlug}/${p.occupation}`);
    expect(new Set(keysSeen).size).toBe(keysSeen.length);
  });

  it('gives every state a pay figure and every city a known state', () => {
    const slugs = new Set(regions.map((r) => r.slug));
    for (const r of regions.filter((r) => r.kind === 'STATE')) {
      expect(payStats.some((p) => p.regionSlug === r.slug), r.slug).toBe(true);
    }
    for (const r of regions.filter((r) => r.parentSlug)) expect(slugs.has(r.parentSlug!), r.slug).toBe(true);
  });

  it('has no duplicate (code, valid_from) pairs', () => {
    const pairs = thresholds.map((t) => `${t.code}@${t.validFrom}`);
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  // The published amounts must match the percentages in § 18g AufenthG and § 6 BeschV.
  describe.each(['2026-01-01', '2027-01-01'])('from %s', (validFrom) => {
    it.each([
      ['DE_BLUE_CARD_STANDARD', 0.5],
      ['DE_BLUE_CARD_REDUCED', 0.453],
      ['DE_BESCHV_6_EXPERIENCE', 0.45],
    ])('%s is %d of the pension contribution ceiling', (code, share) => {
      expect(amountOf(code, validFrom)).toBe(Math.round(amountOf('DE_PENSION_CEILING', validFrom) * share));
    });
  });

  // A year with no thresholds in force would make every eligibility check fail.
  it('leaves no gap between the 2026 and 2027 values of the same code', () => {
    for (const t of thresholds.filter((row) => row.validFrom === '2026-01-01' && row.validTo)) {
      expect(thresholds.some((n) => n.code === t.code && n.validFrom === t.validTo), t.code).toBe(true);
    }
  });
});
