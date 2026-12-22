import { ResponseCache } from './cache';

describe('ResponseCache', () => {
  it('shares one call between identical requests and reuses the answer until it expires', async () => {
    let now = 0;
    const cache = new ResponseCache(1_000, 10, () => now);
    const load = vi.fn(async () => 'answer');

    await Promise.all([cache.get('k', load), cache.get('k', load)]);
    expect(load).toHaveBeenCalledTimes(1);

    now = 999;
    await cache.get('k', load);
    expect(load).toHaveBeenCalledTimes(1);

    now = 1_000;
    await cache.get('k', load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('does not keep failures', async () => {
    const cache = new ResponseCache();
    await expect(cache.get('k', () => Promise.reject(new Error('down')))).rejects.toThrow('down');
    await expect(cache.get('k', async () => 'up')).resolves.toBe('up');
  });

  it('drops the oldest entries above the size limit', async () => {
    const cache = new ResponseCache(60_000, 2);
    const load = vi.fn(async () => 1);
    for (const key of ['a', 'b', 'c']) await cache.get(key, load);
    await cache.get('a', load);
    expect(load).toHaveBeenCalledTimes(4);
  });
});
