import { extractJob, type JobInfo } from '../shared/job';
import { loadProfile } from '../shared/profile';
import type { Theme } from '../shared/theme';
import type { CheckRequest, CheckResponse } from '../shared/types';
import { mountBadge, type BadgeHandle } from './badge';
import { onlyInside, settleThenRun } from './schedule';
import { detectJobSite, PAGE_SELECTORS } from './sites';
import { LOADING_VIEW, toBadgeView } from './view';

let badge: BadgeHandle | null = null;
let lastKey: string | null = null;
let current: { job: JobInfo; salaryOverrideEur?: number } | null = null;
let theme: Theme = 'system';
// Each check gets a number; an answer that arrives after a newer check started is dropped, so a
// slow answer for the previous ad (or an older salary) never overwrites the current one.
let latestCheck = 0;

async function check(job: JobInfo, salaryOverrideEur?: number) {
  const id = ++latestCheck;
  current = { job, salaryOverrideEur };
  const request: CheckRequest = { type: 'visa-planner/check', job, ...(salaryOverrideEur ? { salaryOverrideEur } : {}) };
  badge?.update(LOADING_VIEW);
  let response: CheckResponse;
  try {
    response = (await chrome.runtime.sendMessage(request)) as CheckResponse;
  } catch (error) {
    response = { ok: false, error: String(error) };
  }
  if (id !== latestCheck) return;
  badge?.update(toBadgeView(response));
}

function scan() {
  const site = detectJobSite(window.location.href);
  if (!site) {
    badge?.remove();
    badge = null;
    lastKey = null;
    current = null;
    latestCheck++;
    return;
  }
  const job = extractJob(document, PAGE_SELECTORS[site]);
  if (!job) return; // the job details have not rendered yet
  const key = `${window.location.href}|${job.title}|${job.location}|${job.salary?.annualMinEur}`;
  if (key === lastKey) return;
  lastKey = key;
  badge?.remove();
  badge = mountBadge({
    onSalary: (salary) => void check(job, salary),
    onOpenSettings: () => void chrome.runtime.sendMessage({ type: 'visa-planner/open-settings' }),
  });
  badge.setTheme(theme);
  void check(job);
}

// LinkedIn swaps job ads without a page load, so watch the DOM and re-check when the ad changes.
// Changes inside our own badge are ignored, and a busy page still gets scanned within 1.5 s.
const pageChanged = settleThenRun(scan);
new MutationObserver((mutations) => {
  if (!onlyInside(mutations, 'visa-planner-badge')) pageChanged();
}).observe(document.body, { childList: true, subtree: true });
scan();

async function applyTheme() {
  theme = (await loadProfile()).theme;
  badge?.setTheme(theme);
}

// Saving the profile in Settings restyles the badge and rechecks the ad that is open.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !('profile' in changes)) return;
  void applyTheme();
  if (current) void check(current.job, current.salaryOverrideEur);
});
void applyTheme();
