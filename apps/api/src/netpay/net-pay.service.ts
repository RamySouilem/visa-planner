import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { toIsoDate } from '../common/dates.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { calculateNetPay2026, type NetPayBreakdown, type NetPayParameters } from './calculate.js';
import type { NetPayRequestDto } from './net-pay.dto.js';

const RATE_CODES = [
  'DE_PENSION',
  'DE_UNEMPLOYMENT',
  'DE_HEALTH_GENERAL',
  'DE_HEALTH_REDUCED',
  'DE_HEALTH_AVG_SUPPLEMENT',
  'DE_CARE',
  'DE_CARE_CHILDLESS_SURCHARGE',
] as const;
const CEILING_CODES = ['DE_PENSION_CEILING', 'DE_HEALTH_CEILING'] as const;

export interface NetPaySource {
  code: string;
  value: string;
  legalBasis: string;
  sourceUrl: string;
}

/** The last year whose income tax rules are in code and sourced. */
export const TAX_RULES_YEAR = 2026;

export interface NetPayResponse extends NetPayBreakdown {
  country: 'DE';
  evaluatedOn: string;
  /** Which year's income tax rules were applied. */
  taxRulesYear: number;
  /** True when the wages are paid after TAX_RULES_YEAR: an estimate on the older rules. */
  provisional: boolean;
  /** Shown wherever the figure appears when provisional, otherwise null. */
  provisionalNote: string | null;
  sources: NetPaySource[];
  disclaimer: string;
}

@Injectable()
export class NetPayService {
  constructor(private readonly prisma: PrismaService) {}

  async calculate(dto: NetPayRequestDto, on: Date): Promise<NetPayResponse> {
    // The tax formulas in code are the 2026 ones. For 2027 wages they give a labelled estimate
    // until the 2027 tax and care insurance changes are final and sourced (docs/data-sources.md).
    const year = on.getUTCFullYear();
    if (year < TAX_RULES_YEAR || year > TAX_RULES_YEAR + 1) {
      throw new UnprocessableEntityException(`Net pay is available for ${TAX_RULES_YEAR} and ${TAX_RULES_YEAR + 1} wages only`);
    }
    const provisional = year > TAX_RULES_YEAR;

    const inForce = { validFrom: { lte: on }, OR: [{ validTo: null }, { validTo: { gt: on } }] };
    const [rates, ceilings] = await Promise.all([
      this.prisma.contributionRate.findMany({
        where: { country: 'DE', code: { in: [...RATE_CODES] }, ...inForce },
        include: { source: true },
      }),
      this.prisma.threshold.findMany({
        where: { country: 'DE', code: { in: [...CEILING_CODES] }, ...inForce },
        include: { source: true },
      }),
    ]);

    const rate = new Map(rates.map((r) => [r.code, r]));
    const ceiling = new Map(ceilings.map((c) => [c.code, c]));
    const missing = [...RATE_CODES.filter((c) => !rate.has(c)), ...CEILING_CODES.filter((c) => !ceiling.has(c))];
    if (missing.length > 0) {
      throw new UnprocessableEntityException(
        `No sourced values in force on ${toIsoDate(on)} for: ${missing.join(', ')}`,
      );
    }

    const pct = (code: (typeof RATE_CODES)[number]) => Number(rate.get(code)!.ratePercent);
    const cents = (code: (typeof CEILING_CODES)[number]) => Math.round(Number(ceiling.get(code)!.amountEur) * 100);

    const params: NetPayParameters = {
      pensionCeilingCents: cents('DE_PENSION_CEILING'),
      healthCeilingCents: cents('DE_HEALTH_CEILING'),
      pensionRate: pct('DE_PENSION'),
      unemploymentRate: pct('DE_UNEMPLOYMENT'),
      healthGeneralRate: pct('DE_HEALTH_GENERAL'),
      healthReducedRate: pct('DE_HEALTH_REDUCED'),
      healthSupplementRate: pct('DE_HEALTH_AVG_SUPPLEMENT'),
      careRate: pct('DE_CARE'),
      careChildlessSurcharge: pct('DE_CARE_CHILDLESS_SURCHARGE'),
    };

    const breakdown = calculateNetPay2026(
      {
        annualGrossCents: Math.round(dto.annualSalaryEur * 100),
        childless: dto.hasChildren !== true,
        age: dto.age ?? 30,
        healthSupplementRate: dto.healthSupplementRatePercent,
      },
      params,
    );

    const sources: NetPaySource[] = [
      ...rates.map((r) => ({
        code: r.code,
        value: `${Number(r.ratePercent)}%`,
        legalBasis: r.legalBasis,
        sourceUrl: r.source.url,
      })),
      ...ceilings.map((c) => ({
        code: c.code,
        value: `${c.amountEur.toFixed(2)} EUR`,
        legalBasis: c.legalBasis,
        sourceUrl: c.source.url,
      })),
      {
        code: 'DE_INCOME_TAX_TARIFF_2026',
        value: '§ 32a Abs. 1 EStG formula',
        legalBasis: '§ 32a Abs. 1 EStG, § 39b Abs. 2 EStG, §§ 3 and 4 SolZG',
        sourceUrl: 'https://www.gesetze-im-internet.de/estg/__32a.html',
      },
    ].sort((a, b) => a.code.localeCompare(b.code));

    return {
      country: 'DE',
      evaluatedOn: toIsoDate(on),
      taxRulesYear: TAX_RULES_YEAR,
      provisional,
      provisionalNote: provisional
        ? `Estimate on ${TAX_RULES_YEAR} income tax and care insurance rules: the ${year} changes are not final yet. Contribution ceilings and rates are ${year} values.`
        : null,
      ...breakdown,
      sources,
      disclaimer:
        'An estimate to help you plan, not tax advice. Your payslip depends on your tax class, health insurer and other details.',
    };
  }
}
