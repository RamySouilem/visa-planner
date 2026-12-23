import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { todayUtc } from '../common/dates.js';
import { PayService, TypicalPayResponse } from './pay.service.js';

@Controller('pay')
export class PayController {
  constructor(private readonly pay: PayService) {}

  /**
   * GET /v1/pay/typical?location=München&isco08=2512: the typical annual gross pay for a job ad,
   * with the official source and what the figure covers.
   */
  @Get('typical')
  async typical(@Query('location') location?: string, @Query('isco08') isco08?: string): Promise<TypicalPayResponse> {
    if (location !== undefined && location.length > 200) {
      throw new BadRequestException('location must be at most 200 characters');
    }
    if (isco08 !== undefined && !/^\d{4}$/.test(isco08)) {
      throw new BadRequestException('isco08 must be a 4-digit ISCO-08 code');
    }
    return this.pay.typical(location?.trim() || null, isco08 ?? null, todayUtc());
  }
}
