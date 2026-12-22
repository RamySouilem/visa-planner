import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { SourcesModule } from './sources/sources.module.js';
import { ThresholdsModule } from './thresholds/thresholds.module.js';

@Module({
  imports: [PrismaModule, HealthModule, SourcesModule, ThresholdsModule],
})
export class AppModule {}
