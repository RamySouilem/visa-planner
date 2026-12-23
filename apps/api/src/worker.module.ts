import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module.js';
import { SavedJobsWorkerModule } from './saved-jobs/saved-jobs.module.js';

/** Everything the queue worker needs and nothing HTTP: no controllers are served. */
@Module({
  imports: [PrismaModule, SavedJobsWorkerModule],
})
export class WorkerModule {}
