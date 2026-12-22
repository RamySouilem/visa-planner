import { Module } from '@nestjs/common';
import { EligibilityModule } from './eligibility/eligibility.module.js';
import { HealthModule } from './health/health.module.js';
import { NetPayModule } from './netpay/net-pay.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { RentModule } from './rent/rent.module.js';
import { SourcesModule } from './sources/sources.module.js';
import { ThresholdsModule } from './thresholds/thresholds.module.js';

@Module({
  imports: [PrismaModule, HealthModule, SourcesModule, ThresholdsModule, EligibilityModule, NetPayModule, RentModule],
})
export class AppModule {}
