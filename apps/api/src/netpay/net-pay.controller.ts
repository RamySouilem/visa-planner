import { BadRequestException, Body, Controller, HttpCode, Post } from '@nestjs/common';
import { parseIsoDate, todayUtc } from '../common/dates.js';
import { NetPayRequestDto } from './net-pay.dto.js';
import { NetPayResponse, NetPayService } from './net-pay.service.js';

@Controller('net-pay')
export class NetPayController {
  constructor(private readonly netPay: NetPayService) {}

  /** POST /v1/net-pay: annual and monthly net pay after tax and social insurance. */
  @Post()
  @HttpCode(200)
  async calculate(@Body() dto: NetPayRequestDto): Promise<NetPayResponse> {
    const on = dto.on === undefined ? todayUtc() : parseIsoDate(dto.on);
    if (!on) {
      throw new BadRequestException('on must be a valid calendar date');
    }
    return this.netPay.calculate(dto, on);
  }
}
