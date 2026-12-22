/**
 * A small in-memory cache for API answers in the service worker. LinkedIn often reopens the same
 * ad, and rent does not depend on the salary, so repeated checks reuse answers instead of calling
 * the API again. The service worker is stopped when idle, which empties the cache; that is fine.
 */
export class ResponseCache {
  private readonly entries = new Map<string, { expires: number; value: Promise<unknown> }>();

  constructor(
    private readonly ttlMs = 10 * 60_000,
    private readonly maxEntries = 200,
    private readonly now: () => number = Date.now,
  ) {}

  /**
   * Returns the cached answer for key, or calls load once and caches its promise, so two
   * identical requests in flight share one call. A failed load is not cached.
   */
  get<T>(key: string, load: () => Promise<T>): Promise<T> {
    const hit = this.entries.get(key);
    if (hit && hit.expires > this.now()) return hit.value as Promise<T>;

    const value = load();
    this.entries.delete(key);
    this.entries.set(key, { expires: this.now() + this.ttlMs, value });
    value.catch(() => {
      if (this.entries.get(key)?.value === value) this.entries.delete(key);
    });
    // Maps keep insertion order, so the first key is the oldest.
    while (this.entries.size > this.maxEntries) {
      this.entries.delete(this.entries.keys().next().value as string);
    }
    return value;
  }

  clear(): void {
    this.entries.clear();
  }
}
