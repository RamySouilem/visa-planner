import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import type { Job, Queue } from 'bullmq';
import { parseIsoDate, todayUtc } from '../common/dates.js';
import {
  RECHECK_JOB,
  type RecheckJobData,
  RULES_TICK_EVERY_MS,
  RULES_TICK_JOB,
  type RulesTickJobData,
  SAVED_JOBS_QUEUE,
} from '../queue/queue.constants.js';
import { RulesVersionService } from './rules-version.js';
import { type RecheckOutcome, SavedJobsService } from './saved-jobs.service.js';

const RECHECK_BATCH = 500;

function dateOf(on: string | undefined): Date {
  const parsed = on === undefined ? todayUtc() : parseIsoDate(on);
  if (!parsed) throw new Error(`invalid date ${on}`);
  return parsed;
}

/**
 * The queue worker. Runs in its own process (src/worker.ts), so a burst of rechecks never slows
 * the API down, and scales separately from it.
 *
 * rules-tick fans out: it compares the rules version in force today with each saved job's last
 * check and adds one recheck per stale job. Job ids carry the version, so a tick that runs while
 * rechecks are still queued adds nothing twice, and a worker that was down catches up on start.
 */
@Processor(SAVED_JOBS_QUEUE, { concurrency: 5 })
export class SavedJobsProcessor extends WorkerHost {
  private readonly logger = new Logger(SavedJobsProcessor.name);

  constructor(
    private readonly savedJobs: SavedJobsService,
    private readonly rules: RulesVersionService,
    @InjectQueue(SAVED_JOBS_QUEUE) private readonly queue: Queue,
  ) {
    super();
  }

  async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case RULES_TICK_JOB:
        return this.tick(job.data as RulesTickJobData);
      case RECHECK_JOB:
        return this.recheck(job.data as RecheckJobData);
      default:
        throw new Error(`unknown job ${job.name}`);
    }
  }

  async tick({ on }: RulesTickJobData): Promise<{ version: string; queued: number }> {
    const version = await this.rules.current(dateOf(on));
    let queued = 0;
    let cursor: string | undefined;
    for (;;) {
      const ids = await this.savedJobs.findStale(version, RECHECK_BATCH, cursor);
      if (ids.length === 0) break;
      await this.queue.addBulk(
        ids.map((savedJobId) => ({
          name: RECHECK_JOB,
          data: { savedJobId, trigger: 'RULES_CHANGED', ...(on ? { on } : {}) } satisfies RecheckJobData,
          opts: { jobId: `rules-${savedJobId}-${version.slice(0, 16)}` },
        })),
      );
      queued += ids.length;
      cursor = ids.at(-1);
    }
    if (queued > 0) this.logger.log(`rules version ${version.slice(0, 12)}: queued ${queued} rechecks`);
    return { version, queued };
  }

  async recheck({ savedJobId, trigger, on }: RecheckJobData): Promise<RecheckOutcome | null> {
    const outcome = await this.savedJobs.recheck(savedJobId, trigger, dateOf(on));
    if (outcome?.alertId) {
      this.logger.log(`saved job ${savedJobId}: ${outcome.changes.map((c) => c.message).join('; ')}`);
    }
    return outcome;
  }
}

/** Registers the hourly rules tick with BullMQ's job scheduler and runs one now. */
@Injectable()
export class RulesTickScheduler implements OnApplicationBootstrap {
  constructor(@InjectQueue(SAVED_JOBS_QUEUE) private readonly queue: Queue) {}

  async onApplicationBootstrap(): Promise<void> {
    // Upsert: restarting the worker or running several keeps exactly one schedule.
    await this.queue.upsertJobScheduler(RULES_TICK_JOB, { every: RULES_TICK_EVERY_MS }, { name: RULES_TICK_JOB, data: {} });
    // And one tick at start, so rules that changed while the worker was stopped are caught now.
    await this.queue.add(RULES_TICK_JOB, {}, { jobId: `${RULES_TICK_JOB}-start-${Date.now()}` });
  }
}
