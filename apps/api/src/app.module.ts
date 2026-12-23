import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { EligibilityModule } from './eligibility/eligibility.module.js';
import { HealthModule } from './health/health.module.js';
import { NetPayModule } from './netpay/net-pay.module.js';
import { PayModule } from './pay/pay.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { RentModule } from './rent/rent.module.js';
import { SavedJobsModule } from './saved-jobs/saved-jobs.module.js';
import { SourcesModule } from './sources/sources.module.js';
import { ThresholdsModule } from './thresholds/thresholds.module.js';

/** Requests per client IP per minute. One job ad check makes up to three requests. */
export const RATE_LIMIT_PER_MINUTE = Number(process.env.RATE_LIMIT_PER_MINUTE ?? 120);

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: RATE_LIMIT_PER_MINUTE }]),
    PrismaModule,
    HealthModule,
    SourcesModule,
    ThresholdsModule,
    EligibilityModule,
    NetPayModule,
    RentModule,
    PayModule,
    SavedJobsModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
