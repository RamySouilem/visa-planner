import { Injectable, NotFoundException } from '@nestjs/common';
import { toIsoDate } from '../common/dates.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { typicalPay, type PayMethod } from './typical-pay.js';

export interface TypicalPayResponse {
  query: { location: string | null; isco08: string | null };
  region: { slug: string; nameEn: string; kind: string };
  occupation: { kldb: string; label: string } | null;
  method: PayMethod;
  /** True when the figure is our own calculation from official figures, not a published value. */
  estimate: boolean;
  monthlyMedianEur: string;
  /** Monthly median times 12, rounded to 100 euros: the value the extension suggests. */
  annualEur: number;
  basis: string;
  referenceDate: string;
  validFrom: string;
  source: { key: string; url: string; title: string; publisher: string };
  assumptions: string[];
}

@Injectable()
export class PayService {
  constructor(private readonly prisma: PrismaService) {}

  async typical(location: string | null, isco08: string | null, today: Date): Promise<TypicalPayResponse> {
    const [regions, rows] = await Promise.all([
      this.prisma.region.findMany({ where: { country: 'DE' } }),
      this.prisma.payStat.findMany({
        where: { validFrom: { lte: today }, region: { country: 'DE' } },
        orderBy: { referenceDate: 'desc' },
        include: { region: true, source: true },
      }),
    ]);
    // Newest reference date only, so figures from different years are never mixed.
    const latest = rows[0]?.referenceDate.getTime();
    const current = rows.filter((r) => r.referenceDate.getTime() === latest);
    const figures = current.map((r) => ({
      regionSlug: r.region.slug,
      occupation: r.occupation,
      medianCents: Math.round(Number(r.medianEur) * 100),
    }));
    const pay = typicalPay(location, isco08, regions, figures);
    const row = current[0];
    if (!pay || !row) {
      throw new NotFoundException('No pay statistics are loaded');
    }
    return {
      query: { location, isco08 },
      region: { slug: pay.region.slug, nameEn: pay.region.nameEn, kind: pay.region.kind },
      occupation: pay.occupation,
      method: pay.method,
      estimate: pay.method === 'SCALED_OCCUPATION',
      monthlyMedianEur: (pay.monthlyCents / 100).toFixed(2),
      annualEur: pay.annualEur,
      basis: pay.basis,
      referenceDate: toIsoDate(row.referenceDate),
      validFrom: toIsoDate(row.validFrom),
      source: { key: row.source.key, url: row.source.url, title: row.source.title, publisher: row.source.publisher },
      assumptions: [
        'Median gross pay of full-time employees, including one-off payments; half earn more, half less',
        'Annual figure is the monthly median times 12, rounded to 100 euros',
        'A suggestion only: the visa check uses the salary you accept or type',
      ],
    };
  }
}
