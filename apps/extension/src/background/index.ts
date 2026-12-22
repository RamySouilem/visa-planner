import { runCheck } from '../shared/check';
import { loadProfile } from '../shared/profile';
import type { CheckRequest, CheckResponse } from '../shared/types';

// First install: open Settings so the checks use the user's own background, not the defaults.
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') void chrome.runtime.openOptionsPage();
});

// The content script cannot call the API itself (the page's origin and CSP apply there), so it
// sends the parsed job ad here and the service worker makes the requests.
chrome.runtime.onMessage.addListener((message: CheckRequest | { type: 'visa-planner/open-settings' }, _sender, sendResponse: (r: CheckResponse) => void) => {
  if (message?.type === 'visa-planner/open-settings') {
    void chrome.runtime.openOptionsPage();
    return false;
  }
  if (message?.type !== 'visa-planner/check') return false;
  loadProfile()
    .then((profile) => runCheck(message, profile))
    .then(sendResponse, (error: unknown) => sendResponse({ ok: false, error: String(error) }));
  return true; // keeps the channel open for the async answer
});
