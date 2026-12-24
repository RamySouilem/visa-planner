import { extractJob, type JobInfo } from '../shared/job';
import { loadProfile } from '../shared/profile';
import type { Theme } from '../shared/theme';
import { saveInput } from '../shared/saved';
import { loadJobOverrides, saveJobOverrides, type JobOverrides as Overrides } from '../shared/overrides';
import type { CheckRequest, CheckResponse, CheckResult } from '../shared/types';
import type { SaveJobResponse } from '../background/index';
import { mountBadge, type BadgeHandle } from './badge';
import { onlyInside, settleThenRun } from './schedule';
import { extractLinkedInJob } from './linkedin';
import { detectJobSite, PAGE_SELECTORS, type JobSite } from './sites';
import { countryName } from '../shared/country';
import { loadBrandFont } from './font';
import { loadingView, outsideGermanyView, toBadgeView, UNREADABLE_VIEW, type BadgeView } from './view';

/** How long a job page may take to render its details before the badge says it can't read them. */
const UNREADABLE_AFTER_MS = 8_000;

/**
 * A recheck that answers within this time just swaps the result in: under 0.1 s a change feels
 * instant, so dimming the old result first would only flicker. A slower one dims it until then.
 */
const BUSY_AFTER_MS = 100;

/** LinkedIn's messaging bar sits along the bottom right of every page, so the badge sits above it. */
const BOTTOM_PX: Record<JobSite, number> = { linkedin: 64, stepstone: 16 };

let badge: BadgeHandle | null = null;
let lastKey: string | null = null;
let current: { job: JobInfo; overrides: Overrides } | null = null;
let theme: Theme = 'system';
/** The last successful check of the ad on screen: what Save stores. */
let lastResult: CheckResult | null = null;
// Each check gets a number; an answer that arrives after a newer check started is dropped, so a
// slow answer for the previous ad (or an older salary) never overwrites the current one.
let latestCheck = 0;

async function check(job: JobInfo, overrides: Overrides = {}) {
  const id = ++latestCheck;
  // A recheck of the ad on screen (new salary, category or profile) keeps its result in view.
  const recheck = lastResult !== null && current?.job === job;
  current = { job, overrides };
  const { salaryOverrideEur, iscoOverride } = overrides;
  const request: CheckRequest = {
    type: 'visa-planner/check',
    job,
    ...(salaryOverrideEur ? { salaryOverrideEur } : {}),
    ...(iscoOverride !== undefined ? { iscoOverride } : {}),
  };
  let busy: ReturnType<typeof setTimeout> | undefined;
  if (recheck) busy = setTimeout(() => id === latestCheck && badge?.setBusy(), BUSY_AFTER_MS);
  else badge?.update(loadingView({ location: job.location, hasSalary: Boolean(job.salary || salaryOverrideEur) }));
  let response: CheckResponse;
  try {
    response = (await chrome.runtime.sendMessage(request)) as CheckResponse;
  } catch (error) {
    response = { ok: false, error: String(error) };
  }
  clearTimeout(busy);
  if (id !== latestCheck) return;
  lastResult = response.ok ? response : null;
  badge?.update(toBadgeView(response));
  if (response.ok && response.salaryUsedEur !== null) void refreshSaved(id);
}

const sendSave = (message: object) => chrome.runtime.sendMessage(message).catch((error: unknown) => ({ ok: false, error: String(error) })) as Promise<SaveJobResponse>;

/** Shows whether this ad is already saved. Quiet if the API cannot say. */
async function refreshSaved(id: number) {
  const site = detectJobSite(window.location.href);
  const input = site && lastResult && current ? saveInput(current.job, window.location.href, site, lastResult.salaryUsedEur ?? 0, null, lastResult.profile) : null;
  if (!input) return;
  const res = await sendSave({ type: 'visa-planner/saved-status', url: input.url });
  if (id !== latestCheck) return;
  badge?.setSave({ kind: res.ok && res.job && res.job.annualSalaryEur === input.annualSalaryEur ? 'saved' : 'idle' });
}

async function save() {
  const site = detectJobSite(window.location.href);
  const result = lastResult;
  if (!site || !result || !current || result.salaryUsedEur === null) return;
  const input = saveInput(current.job, window.location.href, site, result.salaryUsedEur, result.isco?.code ?? null, result.profile);
  if (!input) {
    badge?.setSave({ kind: 'error', message: 'This page has no job ad address that can be saved.' });
    return;
  }
  const id = latestCheck;
  // Optimistic: saving almost never fails, so it shows as saved at once and is taken back if not.
  badge?.setSave({ kind: 'saved' });
  const res = await sendSave({ type: 'visa-planner/save-job', input });
  if (id !== latestCheck) return;
  if (!res.ok) badge?.setSave({ kind: 'error', message: `Not saved: ${res.error}` });
}

/** Drops the result of the ad that was on screen, so late answers and Save ignore it. */
function forgetCheck() {
  current = null;
  lastResult = null;
  latestCheck++;
}

/**
 * Rechecks the ad on screen with a changed salary or category, and remembers the change for this
 * ad, so it is still there after opening another ad and coming back.
 */
function override(change: Overrides) {
  if (!current) return;
  const overrides = { ...current.overrides, ...change };
  void saveJobOverrides(window.location.href, overrides);
  void check(current.job, overrides);
}

/** Checks a newly shown ad with what the user entered on it before, if anything. */
async function checkRemembered(job: JobInfo, key: string) {
  const overrides = await loadJobOverrides(window.location.href);
  // Another ad may have opened while storage answered; its own scan checks it.
  if (key !== lastKey) return;
  await check(job, overrides);
}

/** Replaces the badge with a new one for the ad identified by key. */
function mount(key: string) {
  lastKey = key;
  badge?.remove();
  badge = mountBadge({
    // null drops the user's figure, so the ad's own salary is used again.
    onSalary: (salary) => override({ salaryOverrideEur: salary ?? undefined }),
    onCategory: (isco) => override({ iscoOverride: isco }),
    onOpenSettings: () => void chrome.runtime.sendMessage({ type: 'visa-planner/open-settings' }),
    onSave: () => void save(),
    onOpenSaved: () => void chrome.runtime.sendMessage({ type: 'visa-planner/open-saved' }),
  }, document, { bottomPx: BOTTOM_PX[detectJobSite(window.location.href) ?? 'stepstone'] });
  badge.setTheme(theme);
}

/** A badge that explains why there is no check, instead of showing nothing. */
function showNotice(key: string, view: BadgeView) {
  if (key === lastKey) return;
  forgetCheck();
  mount(key);
  badge?.update(view);
}

/** The job page waiting for its details to render, and since when. */
let waiting: { url: string; since: number } | null = null;

function scan() {
  const url = window.location.href;
  const site = detectJobSite(url);
  if (!site) {
    badge?.remove();
    badge = null;
    lastKey = null;
    waiting = null;
    forgetCheck();
    return;
  }
  // LinkedIn first by the ad's id, without class names; the class-name selectors are a fallback.
  const job = (site === 'linkedin' ? extractLinkedInJob(document, url) : null) ?? extractJob(document, PAGE_SELECTORS[site]);
  if (!job) {
    // The job details may not have rendered yet. Give them a few seconds, then say so on the page
    // rather than stay silent: an outdated selector should not look like a broken extension.
    if (waiting?.url !== url) {
      waiting = { url, since: Date.now() };
      // The badge on screen belongs to the previous ad; don't leave its result beside this one.
      if (lastKey && !lastKey.startsWith(`${url}|`)) {
        badge?.remove();
        badge = null;
        lastKey = null;
        forgetCheck();
      }
      setTimeout(scan, UNREADABLE_AFTER_MS + 100);
    } else if (Date.now() - waiting.since >= UNREADABLE_AFTER_MS) {
      showNotice(`${url}|unreadable`, UNREADABLE_VIEW);
    }
    return;
  }
  waiting = null;
  if (job.country && job.country !== 'DE') {
    showNotice(`${url}|${job.title}|${job.country}`, outsideGermanyView(countryName(job.country)));
    return;
  }
  const key = `${url}|${job.title}|${job.location}|${job.salary?.annualMinEur}`;
  if (key === lastKey) return;
  mount(key);
  void checkRemembered(job, key);
}

// LinkedIn swaps job ads without a page load, so watch the DOM and re-check when the ad changes.
// Changes inside our own badge are ignored, and a busy page still gets scanned within 1.5 s.
const pageChanged = settleThenRun(scan);
new MutationObserver((mutations) => {
  if (!onlyInside(mutations, 'visa-planner-badge')) pageChanged();
}).observe(document.body, { childList: true, subtree: true });
loadBrandFont();
scan();

async function applyTheme() {
  theme = (await loadProfile()).theme;
  badge?.setTheme(theme);
}

// Saving the profile in Settings restyles the badge and rechecks the ad that is open.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !('profile' in changes)) return;
  void applyTheme();
  if (current) void check(current.job, current.overrides);
});
void applyTheme();
