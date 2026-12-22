import { runCheck } from '../shared/check';
import { loadProfile } from '../shared/profile';
import type { CheckRequest, CheckResponse } from '../shared/types';

// The content script cannot call the API itself (the page's origin and CSP apply there), so it
// sends the parsed job ad here and the service worker makes the requests.
chrome.runtime.onMessage.addListener((message: CheckRequest, _sender, sendResponse: (r: CheckResponse) => void) => {
  if (message?.type !== 'visa-planner/check') return false;
  loadProfile()
    .then((profile) => runCheck(message, profile))
    .then(sendResponse, (error: unknown) => sendResponse({ ok: false, error: String(error) }));
  return true; // keeps the channel open for the async answer
});
