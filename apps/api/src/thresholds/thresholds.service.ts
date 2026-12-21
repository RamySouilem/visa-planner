import { Injectable } from '@nestjs/common';
import { toIsoDate } from '../common/dates.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface ThresholdQuery {
  country?: string;
  code?: string;
  on: Date;
}

export interface ThresholdDto {
  country: string;
  code: string;
  /** Decimal string with two places, e.g. "50700.00". */
  amountEur: string;
  period: string;
  validFrom: string;
  validTo: string | null;
  legalBasis: string;
  note: string | null;
  source: { key: string; url: string; title: string; publisher: string };
}

@Injectable()
export class ThresholdsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Thresholds in force on the given date: valid_from <= on < valid_to (or no end). */
  async findInForce({ country, code, on }: ThresholdQuery): Promise<ThresholdDto[]> {
    const rows = await this.prisma.threshold.findMany({
      where: {
        ...(country ? { country } : {}),
        ...(code ? { code } : {}),
        validFrom: { lte: on },
        OR: [{ validTo: null }, { validTo: { gt: on } }],
      },
      include: { source: true },
      orderBy: [{ country: 'asc' }, { code: 'asc' }],
    });

    return rows.map((row) => ({
      country: row.country,
      code: row.code,
      amountEur: row.amountEur.toFixed(2),
      period: row.period,
      validFrom: toIsoDate(row.validFrom),
      validTo: row.validTo ? toIsoDate(row.validTo) : null,
      legalBasis: row.legalBasis,
      note: row.note,
      source: {
        key: row.source.key,
        url: row.source.url,
        title: row.source.title,
        publisher: row.source.publisher,
      },
    }));
  }
}
