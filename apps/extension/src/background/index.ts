import { runCheck } from '../shared/check';
import { loadProfile } from '../shared/profile';
import { badgeText, clientKey, jobProfile, newAlerts, SavedJobsApi, type SaveJobInput, type SavedJob } from '../shared/saved';
import { DEFAULT_PROFILE, type CheckRequest, type CheckResponse, type Profile } from '../shared/types';

/** How often the service worker asks the API for new alerts. */
const ALERT_POLL_MINUTES = 30;
const ALERT_ALARM = 'visa-planner/alerts';
const NOTIFIED_KEY = 'notifiedAlertIds';
const SAVED_PAGE = 'saved.html';

export interface SaveJobRequest {
  type: 'visa-planner/save-job';
  input: SaveJobInput;
}
export interface SavedStatusRequest {
  type: 'visa-planner/saved-status';
  url: string;
}
export type SaveJobResponse = { ok: true; job: SavedJob | null } | { ok: false; error: string };

type Message =
  | CheckRequest
  | SaveJobRequest
  | SavedStatusRequest
  | { type: 'visa-planner/open-settings' }
  | { type: 'visa-planner/open-saved' };

async function api(): Promise<SavedJobsApi> {
  const [profile, key] = await Promise.all([loadProfile(), clientKey()]);
  return new SavedJobsApi(profile.apiBaseUrl, key);
}

const openSaved = () => chrome.tabs.create({ url: chrome.runtime.getURL(SAVED_PAGE) });

// First install: open Settings so the checks use the user's own background, not the defaults.
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') void chrome.runtime.openOptionsPage();
  void chrome.alarms.create(ALERT_ALARM, { periodInMinutes: ALERT_POLL_MINUTES, delayInMinutes: 1 });
});
chrome.runtime.onStartup.addListener(() => void pollAlerts());

// The content script cannot call the API itself (the page's origin and CSP apply there), so it
// sends the parsed job ad here and the service worker makes the requests.
chrome.runtime.onMessage.addListener((message: Message, _sender, sendResponse: (r: CheckResponse | SaveJobResponse) => void) => {
  switch (message?.type) {
    case 'visa-planner/open-settings':
      void chrome.runtime.openOptionsPage();
      return false;
    case 'visa-planner/open-saved':
      void openSaved();
      return false;
    case 'visa-planner/check':
      loadProfile()
        .then((profile) => runCheck(message, profile))
        .then(sendResponse, (error: unknown) => sendResponse({ ok: false, error: String(error) }));
      return true; // keeps the channel open for the async answer
    case 'visa-planner/save-job':
      api()
        .then((client) => client.save(message.input))
        .then((job) => sendResponse({ ok: true, job }), (error: unknown) => sendResponse({ ok: false, error: errorText(error) }));
      return true;
    case 'visa-planner/saved-status':
      api()
        .then((client) => client.list(message.url))
        .then((res) => sendResponse({ ok: true, job: res.jobs[0] ?? null }), (error: unknown) => sendResponse({ ok: false, error: errorText(error) }));
      return true;
    default:
      return false;
  }
});

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Asks the API for unread alerts, shows the count on the toolbar icon and a notification for
 * each alert not shown before. Quiet when the API is down: the next poll tries again.
 */
async function pollAlerts(): Promise<void> {
  try {
    const unread = await (await api()).alerts(true);
    await chrome.action.setBadgeText({ text: badgeText(unread.length) });
    await chrome.action.setBadgeBackgroundColor({ color: '#d1242f' });
    const notified = ((await chrome.storage.local.get(NOTIFIED_KEY))[NOTIFIED_KEY] as string[] | undefined) ?? [];
    const { fresh, remember } = newAlerts(unread, notified);
    for (const alert of fresh.slice(-3)) {
      await chrome.notifications.create(alert.id, {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icon-128.png'),
        title: `A rule change affects: ${alert.job.title}`,
        message: alert.changes.map((c) => c.message).slice(0, 2).join('\n'),
        priority: 1,
      });
    }
    await chrome.storage.local.set({ [NOTIFIED_KEY]: remember });
  } catch {
    // The API is often off on a laptop; there is nothing to tell the user until it answers.
  }
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALERT_ALARM) void pollAlerts();
});
chrome.notifications.onClicked.addListener((id) => {
  void chrome.notifications.clear(id);
  void openSaved();
});

// Saving Settings rechecks the saved jobs with the new background (the API queues the rechecks).
// The Saved jobs page also refreshes the toolbar count when alerts are read.
chrome.storage.onChanged.addListener((changes, area) => {
  // A theme or API address change alone needs no recheck.
  const { oldValue, newValue } = (changes.profile ?? {}) as { oldValue?: Partial<Profile>; newValue?: Partial<Profile> };
  const background = (p: Partial<Profile> | undefined) => JSON.stringify(jobProfile({ ...DEFAULT_PROFILE, ...p }));
  if (area === 'sync' && newValue && background(oldValue) !== background(newValue)) {
    void loadProfile().then(async (profile) => (await api()).updateProfile(jobProfile(profile))).catch(() => undefined);
  }
  if (area === 'local' && 'alertsReadAt' in changes) void pollAlerts();
});
