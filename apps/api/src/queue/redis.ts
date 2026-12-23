import type { RedisOptions } from 'bullmq';

/**
 * Redis connection for BullMQ from REDIS_URL (redis:// or rediss:// for TLS, as on AWS
 * ElastiCache). Defaults to the docker compose Redis.
 */
export function redisConnection(url = process.env.REDIS_URL ?? 'redis://localhost:6379'): RedisOptions {
  const parsed = new URL(url);
  if (parsed.protocol !== 'redis:' && parsed.protocol !== 'rediss:') {
    throw new Error('REDIS_URL must start with redis:// or rediss://');
  }
  const db = parsed.pathname.replace('/', '');
  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 6379,
    ...(parsed.username ? { username: decodeURIComponent(parsed.username) } : {}),
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
    ...(db ? { db: Number(db) } : {}),
    ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}),
  };
}
