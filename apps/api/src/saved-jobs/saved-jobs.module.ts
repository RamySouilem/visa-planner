import { Module } from '@nestjs/common';
import { EligibilityModule } from '../eligibility/eligibility.module.js';
import { NetPayModule } from '../netpay/net-pay.module.js';
import { QueueModule } from '../queue/queue.module.js';
import { RulesTickScheduler, SavedJobsProcessor } from './saved-jobs.processor.js';
import { AlertsController, SavedJobsController } from './saved-jobs.controller.js';
import { RulesVersionService } from './rules-version.js';
import { SavedJobsService } from './saved-jobs.service.js';

/** Saved jobs and their alerts: shared by the HTTP API and the queue worker. */
@Module({
  imports: [EligibilityModule, NetPayModule, QueueModule],
  providers: [SavedJobsService, RulesVersionService],
  exports: [SavedJobsService, RulesVersionService, QueueModule],
})
export class SavedJobsCoreModule {}

/** The HTTP routes, imported by AppModule. Adds jobs to the queue but never processes them. */
@Module({
  imports: [SavedJobsCoreModule],
  controllers: [SavedJobsController, AlertsController],
})
export class SavedJobsModule {}

/** The queue worker, imported by WorkerModule (src/worker.ts). */
@Module({
  imports: [SavedJobsCoreModule],
  providers: [SavedJobsProcessor, RulesTickScheduler],
})
export class SavedJobsWorkerModule {}
