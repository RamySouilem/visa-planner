import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { todayUtc } from '../common/dates.js';
import { RentResponse, RentService } from './rent.service.js';

@Controller('rent')
export class RentController {
  constructor(private readonly rent: RentService) {}

  /** GET /v1/rent?location=München, Bayern: rent per m² and flat estimates, with the source. */
  @Get()
  async forLocation(@Query('location') location?: string): Promise<RentResponse> {
    if (location === undefined || location.trim().length === 0 || location.length > 200) {
      throw new BadRequestException('location is required (at most 200 characters)');
    }
    return this.rent.forLocation(location, todayUtc());
  }
}
