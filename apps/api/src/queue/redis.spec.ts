import { redisConnection } from './redis.js';

describe('redisConnection', () => {
  it('reads host and port', () => {
    expect(redisConnection('redis://localhost:6379')).toEqual({ host: 'localhost', port: 6379 });
  });

  it('reads credentials, database and TLS', () => {
    expect(redisConnection('rediss://app:p%40ss@cache.example.com:6380/2')).toEqual({
      host: 'cache.example.com',
      port: 6380,
      username: 'app',
      password: 'p@ss',
      db: 2,
      tls: {},
    });
  });

  it('rejects other schemes', () => {
    expect(() => redisConnection('http://localhost:6379')).toThrow(/REDIS_URL/);
  });
});
