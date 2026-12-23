import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { firefoxManifest, GECKO_ID, withoutPort } from './firefox';

const chromeManifest = JSON.parse(readFileSync(resolve(import.meta.dirname, '../public/manifest.json'), 'utf8'));

describe('firefoxManifest', () => {
  it('runs the background as a module event page instead of a service worker', () => {
    const manifest = firefoxManifest(chromeManifest);
    expect(manifest.background).toEqual({ scripts: ['background.js'], type: 'module' });
  });

  it('drops ports from host permissions, which Firefox would never match', () => {
    const manifest = firefoxManifest(chromeManifest);
    expect(manifest.host_permissions).toEqual(['http://localhost/*']);
    expect(manifest.optional_host_permissions).toEqual(['https://*/*']);
  });

  it.each([
    ['http://localhost:3000/*', 'http://localhost/*'],
    ['https://api.example.com:8443/v1/*', 'https://api.example.com/v1/*'],
    ['https://*/*', 'https://*/*'],
    ['https://www.linkedin.com/*', 'https://www.linkedin.com/*'],
  ])('withoutPort(%s) is %s', (pattern, expected) => {
    expect(withoutPort(pattern)).toBe(expected);
  });

  it('adds a fixed gecko id and keeps everything else as in the Chrome manifest', () => {
    const { background: _b, browser_specific_settings, host_permissions: _h, optional_host_permissions: _o, ...rest } = firefoxManifest(chromeManifest);
    const { background: _c, host_permissions: _ch, optional_host_permissions: _co, ...chromeRest } = chromeManifest;
    expect(browser_specific_settings).toEqual({ gecko: { id: GECKO_ID, strict_min_version: '128.0' } });
    expect(rest).toEqual(chromeRest);
  });

  it('does not change the Chrome manifest it reads', () => {
    const copy = structuredClone(chromeManifest);
    firefoxManifest(copy);
    expect(copy).toEqual(chromeManifest);
  });

  it('fails loudly when there is no service worker to convert', () => {
    expect(() => firefoxManifest({ manifest_version: 3 })).toThrow(/service_worker/);
  });
});
