import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { toIsoDate } from '../common/dates.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface RuleRow {
  code: string;
  /** Decimal string, e.g. "50700.00" or "18.6". */
  value: string;
  validFrom: Date;
}

/**
 * A fingerprint of every sourced value in force on a date, plus the tax year. It changes when a
 * person adds a new row and when a stored row comes into force (for example on 1 January), which
 * are the two ways a rule changes. Content, not ids, so reloading the seed changes nothing.
 */
export function rulesVersion(year: number, rows: RuleRow[]): string {
  const lines = rows.map((r) => `${r.code}|${r.value}|${toIsoDate(r.validFrom)}`).sort();
  return createHash('sha256').update(`tax-year|${year}\n${lines.join('\n')}`).digest('hex');
}

@Injectable()
export class RulesVersionService {
  constructor(private readonly prisma: PrismaService) {}

  async current(on: Date): Promise<string> {
    const inForce = { country: 'DE', validFrom: { lte: on }, OR: [{ validTo: null }, { validTo: { gt: on } }] };
    const [thresholds, rates] = await Promise.all([
      this.prisma.threshold.findMany({ where: inForce, select: { code: true, amountEur: true, validFrom: true } }),
      this.prisma.contributionRate.findMany({ where: inForce, select: { code: true, ratePercent: true, validFrom: true } }),
    ]);
    return rulesVersion(on.getUTCFullYear(), [
      ...thresholds.map((t) => ({ code: t.code, value: t.amountEur.toFixed(2), validFrom: t.validFrom })),
      ...rates.map((r) => ({ code: r.code, value: r.ratePercent.toFixed(3), validFrom: r.validFrom })),
    ]);
  }
}
