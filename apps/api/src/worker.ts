import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { WorkerModule } from './worker.module.js';

// The BullMQ worker: rechecks saved jobs when the rules change. Run it next to the API:
//   pnpm --filter @visa-planner/api start:worker:dev
async function bootstrap() {
  const app = await NestFactory.createApplicationContext(WorkerModule);
  // SIGTERM (docker stop, ECS) closes the worker gracefully: the job in progress finishes.
  app.enableShutdownHooks();
  new Logger('Worker').log('Processing the saved-jobs queue');
}

await bootstrap();
