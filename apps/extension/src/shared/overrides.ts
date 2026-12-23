import { canonicalJobUrl } from './saved';

/**
 * What the user typed or picked on one job ad's badge: a salary for an ad without one, and a
 * corrected job category. Kept in chrome.storage.local per ad, so the entries are still there
 * after opening another ad and coming back, or reloading the page. Nothing leaves the browser.
 */
export interface JobOverrides {
  salaryOverrideEur?: number;
  /** Job category picked by the user; null for "none of these", left out to guess from the title. */
  iscoOverride?: string | null;
}

interface Remembered extends JobOverrides {
  /** When the entry was last changed, so the oldest are dropped first. */
  at: number;
}

export type RememberedOverrides = Record<string, Remembered>;

export const OVERRIDES_KEY = 'jobOverrides';
/** Enough for weeks of job hunting; the oldest entries are dropped beyond it. */
export const MAX_REMEMBERED = 300;

/** The entry for one ad, keeping only well-formed fields, so stale or odd data can't break a check. */
export function overridesFor(all: unknown, url: string): JobOverrides {
  const entry = typeof all === 'object' && all !== null ? (all as Record<string, unknown>)[url] : undefined;
  if (typeof entry !== 'object' || entry === null) return {};
  const { salaryOverrideEur, iscoOverride } = entry as Record<string, unknown>;
  return {
    ...(typeof salaryOverrideEur === 'number' && Number.isFinite(salaryOverrideEur) && salaryOverrideEur > 0 ? { salaryOverrideEur } : {}),
    ...(iscoOverride === null || (typeof iscoOverride === 'string' && /^\d{4}$/.test(iscoOverride)) ? { iscoOverride } : {}),
  };
}

/** all with the entry for url replaced (or removed when empty), trimmed to the newest max. */
export function withOverrides(all: unknown, url: string, overrides: JobOverrides, now: number, max = MAX_REMEMBERED): RememberedOverrides {
  const next: RememberedOverrides = {};
  if (typeof all === 'object' && all !== null) {
    for (const [key, value] of Object.entries(all as Record<string, unknown>)) {
      if (key === url || typeof value !== 'object' || value === null) continue;
      next[key] = { ...overridesFor(all, key), at: Number((value as { at?: unknown }).at) || 0 };
    }
  }
  const clean = overridesFor({ [url]: overrides }, url);
  if (Object.keys(clean).length > 0) next[url] = { ...clean, at: now };
  const keys = Object.keys(next);
  if (keys.length <= max) return next;
  const keep = new Set(keys.sort((a, b) => next[b]!.at - next[a]!.at).slice(0, max));
  return Object.fromEntries(Object.entries(next).filter(([key]) => keep.has(key)));
}

/** What the user entered on the ad at href before, or nothing. */
export async function loadJobOverrides(href: string): Promise<JobOverrides> {
  const url = canonicalJobUrl(href);
  if (!url) return {};
  try {
    return overridesFor((await chrome.storage.local.get(OVERRIDES_KEY))[OVERRIDES_KEY], url);
  } catch {
    return {};
  }
}

// One write at a time, so two quick changes don't overwrite each other's read.
let writes: Promise<void> = Promise.resolve();

/** Remembers what the user entered on the ad at href. Best effort: a failed write only means it's asked again. */
export function saveJobOverrides(href: string, overrides: JobOverrides): Promise<void> {
  const url = canonicalJobUrl(href);
  if (!url) return Promise.resolve();
  writes = writes
    .then(async () => {
      const all = (await chrome.storage.local.get(OVERRIDES_KEY))[OVERRIDES_KEY];
      await chrome.storage.local.set({ [OVERRIDES_KEY]: withOverrides(all, url, overrides, Date.now()) });
    })
    .catch(() => undefined);
  return writes;
}
