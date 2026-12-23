import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

/**
 * The Firefox add-on id. Firefox needs a fixed id to keep the add-on's storage between loads
 * and to sign it; Chrome derives its id from the key instead, so only the Firefox build has it.
 */
export const GECKO_ID = 'visa-planner@ramysouilem.github.io';

/**
 * Firefox 128 (ESR) is the oldest release we target: from Firefox 127 the host permissions
 * declared in the manifest are granted at install, so the badge and the localhost API work
 * without a trip to about:addons.
 * https://developer.mozilla.org/docs/Mozilla/Add-ons/WebExtensions/manifest.json/host_permissions
 */
export const GECKO_MIN_VERSION = '128.0';

interface Manifest {
  background?: { service_worker?: string; scripts?: string[]; type?: string };
  host_permissions?: string[];
  optional_host_permissions?: string[];
  [key: string]: unknown;
}

/**
 * Drops the port from a match pattern: "http://localhost:3000/*" becomes "http://localhost/*".
 * Firefox accepts and shows a pattern with a port, but it matches nothing, so the API calls get
 * no host access and fail CORS (bug 1362809; https://bugzilla.mozilla.org/show_bug.cgi?id=2052000).
 * Without a port the pattern matches every port of the host.
 */
export function withoutPort(pattern: string): string {
  return pattern.replace(/^([a-z*]+:\/\/[^/:]+):(\d+|\*)\//, '$1/');
}

/**
 * Turns the Chrome manifest into a Firefox one. Firefox runs MV3 backgrounds as event pages
 * from `background.scripts` and does not support `background.service_worker`, so the same
 * background.js is listed as a module script instead.
 * https://developer.mozilla.org/docs/Mozilla/Add-ons/WebExtensions/manifest.json/background
 */
export function firefoxManifest(chrome: Manifest): Manifest {
  const { background, host_permissions, optional_host_permissions, ...rest } = chrome;
  const worker = background?.service_worker;
  if (!worker) throw new Error('The Chrome manifest has no background.service_worker to convert');
  return {
    ...rest,
    ...(host_permissions ? { host_permissions: host_permissions.map(withoutPort) } : {}),
    ...(optional_host_permissions ? { optional_host_permissions: optional_host_permissions.map(withoutPort) } : {}),
    background: { scripts: [worker], ...(background.type ? { type: background.type } : {}) },
    browser_specific_settings: {
      gecko: { id: GECKO_ID, strict_min_version: GECKO_MIN_VERSION },
    },
  };
}

/**
 * Vite plugin for the last build step: copies the finished Chrome build in `dist` to
 * `dist-firefox` and rewrites its manifest for Firefox. The code is the same for both
 * browsers; Firefox also answers the `chrome.*` APIs the extension uses.
 */
export function firefoxBuild(root: string): Plugin {
  return {
    name: 'visa-planner:firefox',
    apply: 'build',
    closeBundle() {
      const from = join(root, 'dist');
      const to = join(root, 'dist-firefox');
      rmSync(to, { recursive: true, force: true });
      cpSync(from, to, { recursive: true });
      const manifestPath = join(to, 'manifest.json');
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Manifest;
      writeFileSync(manifestPath, `${JSON.stringify(firefoxManifest(manifest), null, 2)}\n`);
    },
  };
}
