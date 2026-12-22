import { Module } from '@nestjs/common';
import { NetPayController } from './net-pay.controller.js';
import { NetPayService } from './net-pay.service.js';

@Module({
  controllers: [NetPayController],
  providers: [NetPayService],
})
export class NetPayModule {}
