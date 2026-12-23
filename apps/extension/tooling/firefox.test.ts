import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { firefoxManifest, GECKO_ID } from './firefox';

const chromeManifest = JSON.parse(readFileSync(resolve(import.meta.dirname, '../public/manifest.json'), 'utf8'));

describe('firefoxManifest', () => {
  it('runs the background as a module event page instead of a service worker', () => {
    const manifest = firefoxManifest(chromeManifest);
    expect(manifest.background).toEqual({ scripts: ['background.js'], type: 'module' });
  });

  it('adds a fixed gecko id and keeps everything else as in the Chrome manifest', () => {
    const { background: _b, browser_specific_settings, ...rest } = firefoxManifest(chromeManifest);
    const { background: _c, ...chromeRest } = chromeManifest;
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
