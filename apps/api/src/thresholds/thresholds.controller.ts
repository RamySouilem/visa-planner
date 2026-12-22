import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { parseIsoDate, todayUtc } from '../common/dates.js';
import { ThresholdDto, ThresholdsService } from './thresholds.service.js';

const COUNTRY = /^[A-Z]{2}$/;
const CODE = /^[A-Z0-9_]{1,64}$/;

@Controller('thresholds')
export class ThresholdsController {
  constructor(private readonly thresholds: ThresholdsService) {}

  /**
   * GET /v1/thresholds?country=DE&code=DE_BLUE_CARD_STANDARD&on=2026-06-01
   * All parameters are optional; `on` defaults to today (UTC).
   */
  @Get()
  async list(
    @Query('country') country?: string,
    @Query('code') code?: string,
    @Query('on') on?: string,
  ): Promise<ThresholdDto[]> {
    if (country !== undefined && !COUNTRY.test(country)) {
      throw new BadRequestException('country must be an ISO 3166-1 alpha-2 code, e.g. DE');
    }
    if (code !== undefined && !CODE.test(code)) {
      throw new BadRequestException('code must contain only A-Z, 0-9 and _');
    }
    const date = on === undefined ? todayUtc() : parseIsoDate(on);
    if (!date) {
      throw new BadRequestException('on must be a date in YYYY-MM-DD format');
    }
    return this.thresholds.findInForce({ country, code, on: date });
  }
}
