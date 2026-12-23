import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { SAVED_JOBS_QUEUE } from './queue.constants.js';
import { redisConnection } from './redis.js';

/** BullMQ on Redis. Imported by the API (to add jobs) and by the worker (to process them). */
@Module({
  imports: [
    BullModule.forRoot({
      connection: redisConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5_000 },
        // Keep recent jobs for inspection; a failed job is dropped after a day so the next
        // rules tick can add it again.
        removeOnComplete: { count: 1_000 },
        removeOnFail: { age: 24 * 3600 },
      },
    }),
    BullModule.registerQueue({ name: SAVED_JOBS_QUEUE }),
  ],
  exports: [BullModule],
})
export class QueueModule {}
