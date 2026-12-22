import { INestApplication, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';

/** Shared HTTP setup for the server and the e2e tests. */
export function configureApp(app: INestApplication): INestApplication {
  // Security headers. The API serves JSON only, so the defaults fit.
  app.use(helmet());
  app.setGlobalPrefix('v1', { exclude: ['health', 'health/ready'] });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.enableShutdownHooks();
  return app;
}
