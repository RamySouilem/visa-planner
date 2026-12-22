import { defineConfig } from 'prisma/config';

// DATABASE_URL comes from the environment (see .env.example at the repo root).
// `prisma generate` does not need a database, so a placeholder keeps it working in CI.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? 'postgresql://placeholder:placeholder@localhost:5432/placeholder',
  },
});
