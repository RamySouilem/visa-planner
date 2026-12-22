import { sources, thresholds } from '../../prisma/seed-data.js';
import type { ThresholdCode, ThresholdSet } from './types.js';

/** The seeded 2026 thresholds as a ThresholdSet, so tests use the same sourced values. */
export function seededThresholds2026(): ThresholdSet {
  const set = {} as ThresholdSet;
  for (const t of thresholds.filter((row) => row.validFrom === '2026-01-01')) {
    const source = sources.find((s) => s.key === t.sourceKey);
    if (!source) throw new Error(`unknown source ${t.sourceKey}`);
    set[t.code as ThresholdCode] = {
      code: t.code,
      amountCents: Math.round(Number(t.amountEur) * 100),
      validFrom: t.validFrom,
      legalBasis: t.legalBasis,
      source: { key: source.key, url: source.url },
    };
  }
  return set;
}
