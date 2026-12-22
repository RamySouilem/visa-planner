import { BadRequestException, Body, Controller, HttpCode, Post } from '@nestjs/common';
import { parseIsoDate, todayUtc } from '../common/dates.js';
import { EligibilityRequestDto } from './eligibility.dto.js';
import { EligibilityResponse, EligibilityService } from './eligibility.service.js';

@Controller('eligibility')
export class EligibilityController {
  constructor(private readonly eligibility: EligibilityService) {}

  /** POST /v1/eligibility: evaluates every German work route for one job and person. */
  @Post()
  @HttpCode(200)
  async evaluate(@Body() dto: EligibilityRequestDto): Promise<EligibilityResponse> {
    const on = dto.on === undefined ? todayUtc() : parseIsoDate(dto.on);
    if (!on) {
      throw new BadRequestException('on must be a valid calendar date');
    }
    return this.eligibility.evaluate(dto, on);
  }
}
