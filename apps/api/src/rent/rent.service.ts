import { Injectable, NotFoundException } from '@nestjs/common';
import { toIsoDate } from '../common/dates.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { matchRegion } from './match-region.js';

/**
 * Flat sizes for the estimate. These are our own assumptions for a single person relocating,
 * not official figures, and the response says so.
 */
const FLAT_SIZES = [
  { rooms: 1, sizeM2: 40 },
  { rooms: 2, sizeM2: 60 },
] as const;

export interface RentResponse {
  query: string;
  matched: boolean;
  region: { slug: string; name: string; nameEn: string; kind: string };
  eurPerM2: string;
  /** ASKING: advertised rents for new lettings. EXISTING: all current tenancies (census). */
  measure: 'ASKING' | 'EXISTING';
  estimates: { rooms: number; sizeM2: number; monthlyColdRentEur: string }[];
  referenceDate: string;
  note: string | null;
  source: { key: string; url: string; title: string; publisher: string };
  assumptions: string[];
}

@Injectable()
export class RentService {
  constructor(private readonly prisma: PrismaService) {}

  async forLocation(location: string, today: Date): Promise<RentResponse> {
    // Only regions with rent figures: a state that has pay figures but no rent must not match.
    const regions = await this.prisma.region.findMany({ where: { country: 'DE', rentStats: { some: {} } } });
    const match = matchRegion(location, regions);
    const region = match ?? regions.find((r) => r.slug === 'germany');
    if (!region) {
      throw new NotFoundException('No rent statistics are loaded');
    }

    const stat = await this.prisma.rentStat.findFirst({
      where: { regionId: region.id, validFrom: { lte: today } },
      // An asking rent first: it is what someone moving there pays. Then the newest figure.
      orderBy: [{ measure: 'asc' }, { referenceDate: 'desc' }],
      include: { source: true },
    });
    if (!stat) {
      throw new NotFoundException(`No rent statistics for ${region.nameEn}`);
    }

    const perM2Cents = Math.round(Number(stat.eurPerM2) * 100);
    return {
      query: location,
      matched: match !== null,
      region: { slug: region.slug, name: region.name, nameEn: region.nameEn, kind: region.kind },
      eurPerM2: stat.eurPerM2.toFixed(2),
      measure: stat.measure,
      estimates: FLAT_SIZES.map(({ rooms, sizeM2 }) => ({
        rooms,
        sizeM2,
        monthlyColdRentEur: ((perM2Cents * sizeM2) / 100).toFixed(2),
      })),
      referenceDate: toIsoDate(stat.referenceDate),
      note: stat.note,
      source: {
        key: stat.source.key,
        url: stat.source.url,
        title: stat.source.title,
        publisher: stat.source.publisher,
      },
      assumptions: [
        'Flat sizes of 40 m² (1 room) and 60 m² (2 rooms) are our assumption',
        'Net cold rent only: heating, water and other service charges come on top',
        ...(stat.measure === 'EXISTING'
          ? ['Average of existing tenancies, not asking rents: a new contract usually costs more']
          : []),
        ...(match === null ? ['City not in our data yet: showing the national average'] : []),
      ],
    };
  }
}
