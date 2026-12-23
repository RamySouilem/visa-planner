import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { loadProfile, saveProfile } from '../shared/profile';
import { Logo } from '../shared/Logo';
import { THEMES } from '../shared/theme';
import { DEFAULT_PROFILE, type Profile } from '../shared/types';

type Status = { kind: 'ok' | 'error'; text: string } | null;
type ApiState = 'checking' | 'up' | 'down';

async function ping(base: string): Promise<ApiState> {
  try {
    const res = await fetch(`${base.replace(/\/+$/, '')}/health`);
    return res.ok ? 'up' : 'down';
  } catch {
    return 'down';
  }
}

/**
 * The sites the extension needs: the default API address and the job sites its content script
 * runs on. Chrome grants them at install. Firefox can leave them off (or the user can turn them
 * off), and then the badge never appears, so Settings says so and offers to allow them.
 */
function siteOrigins(): string[] {
  const manifest = chrome.runtime.getManifest();
  return [...new Set([...(manifest.host_permissions ?? []), ...(manifest.content_scripts ?? []).flatMap((c) => c.matches ?? [])])];
}

const hasSiteAccess = () => chrome.permissions.contains({ origins: siteOrigins() }).catch(() => true);

const API_TEXT: Record<ApiState, string> = { checking: 'Checking the API…', up: 'API connected', down: 'No answer from the API' };

export function App() {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [status, setStatus] = useState<Status>(null);
  const [api, setApi] = useState<ApiState>('checking');
  const [siteAccess, setSiteAccess] = useState(true);

  useEffect(() => {
    void loadProfile().then((p) => {
      setProfile(p);
      void ping(p.apiBaseUrl).then(setApi);
    });
    const refresh = () => void hasSiteAccess().then(setSiteAccess);
    refresh();
    // Access can also change in about:addons or the browser's extensions menu.
    chrome.permissions.onAdded.addListener(refresh);
    chrome.permissions.onRemoved.addListener(refresh);
    return () => {
      chrome.permissions.onAdded.removeListener(refresh);
      chrome.permissions.onRemoved.removeListener(refresh);
    };
  }, []);

  const allowSites = async () => {
    try {
      // Called straight from the click, before any await, so the browser counts it as the user's.
      const granted = await chrome.permissions.request({ origins: siteOrigins() });
      setSiteAccess(granted);
      if (granted) setApi(await ping(profile.apiBaseUrl));
    } catch (error) {
      setStatus({ kind: 'error', text: `Could not ask for access: ${error instanceof Error ? error.message : String(error)}` });
    }
  };

  // Preview the theme as soon as it is picked; it is stored with Save like the rest.
  useEffect(() => {
    document.documentElement.dataset.theme = profile.theme;
  }, [profile.theme]);

  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => {
    setStatus(null);
    setProfile((p) => ({ ...p, [key]: value }));
  };
  const num = (key: 'age' | 'experienceYearsInLastFive' | 'itExperienceYearsInLastSeven') => (e: ChangeEvent<HTMLInputElement>) =>
    set(key, Number(e.target.value));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    let api: URL;
    try {
      api = new URL(profile.apiBaseUrl);
    } catch {
      setStatus({ kind: 'error', text: 'Enter a full API address, like http://localhost:3000' });
      return;
    }
    // localhost:3000 is in the manifest; any other API address needs the user's consent. The
    // pattern leaves out the port: Firefox never matches a pattern that has one.
    const pattern = `${api.protocol}//${api.hostname}/*`;
    if (api.origin !== 'http://localhost:3000' && !(await chrome.permissions.request({ origins: [pattern] }))) {
      setStatus({ kind: 'error', text: 'Not saved: the browser needs access to that address' });
      return;
    }
    await saveProfile(profile);
    setStatus({ kind: 'ok', text: 'Saved. Open job ads and your saved jobs update by themselves.' });
    setApi('checking');
    setApi(await ping(profile.apiBaseUrl));
  };

  return (
    <main>
      <h1>
        <Logo />
      </h1>
      <p>Fill in your background once. Then open a job ad on LinkedIn or StepStone to see your visa routes, net pay and rent.</p>
      <p>
        <a className="saved-link" href="saved.html" target="_blank" rel="noopener">
          Saved jobs
        </a>{' '}
        rechecked when the rules change.
      </p>
      {!siteAccess && (
        <div className="access" role="alert">
          <p>
            The browser hasn’t given Visa Planner access to LinkedIn, StepStone and the API on localhost, so no badge can
            appear on job ads.
          </p>
          <button type="button" onClick={() => void allowSites()}>
            Allow access
          </button>
        </div>
      )}
      <form onSubmit={onSubmit}>
        <fieldset>
          <legend>Your background</legend>
          <label className="field">
            Qualification
            <select value={profile.qualification} onChange={(e) => set('qualification', e.target.value as Profile['qualification'])}>
              <option value="degree">University degree</option>
              <option value="vocational">Vocational training</option>
              <option value="none">None recognised</option>
            </select>
          </label>
          <label className="field">
            Degree earned in the last 3 years
            <input type="checkbox" checked={profile.degreeWithinLastThreeYears} onChange={(e) => set('degreeWithinLastThreeYears', e.target.checked)} />
          </label>
          <label className="field">
            Years of work in the last 5
            <input type="number" min={0} max={5} value={profile.experienceYearsInLastFive} onChange={num('experienceYearsInLastFive')} />
          </label>
          <label className="field">
            Years of IT work in the last 7
            <input type="number" min={0} max={7} value={profile.itExperienceYearsInLastSeven} onChange={num('itExperienceYearsInLastSeven')} />
          </label>
          <label className="field">
            Age
            <input type="number" min={16} max={100} value={profile.age} onChange={num('age')} />
          </label>
          <label className="field">
            Children
            <input type="checkbox" checked={profile.hasChildren} onChange={(e) => set('hasChildren', e.target.checked)} />
          </label>
        </fieldset>
        <fieldset>
          <legend>Theme</legend>
          <div className="themes">
            {THEMES.map((t) => (
              <label key={t.value} className="theme">
                <input type="radio" name="theme" value={t.value} checked={profile.theme === t.value} onChange={() => set('theme', t.value)} />
                <span className="swatch" data-theme={t.value} aria-hidden="true">
                  <span className="ink" />
                  <span className="accent" />
                  <span className="status" />
                </span>
                <span className="name">{t.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>API</legend>
          <label className="field stack">
            Address
            <input type="url" value={profile.apiBaseUrl} onChange={(e) => set('apiBaseUrl', e.target.value)} />
          </label>
          <p className="api" data-state={api} role="status">
            {API_TEXT[api]}
            {api === 'down' && (
              <span>
                . Start it from the repository folder with <code>docker compose --profile api up -d --build</code>
              </span>
            )}
          </p>
          <p className="hint">Your profile stays in this browser and is only sent to this address.</p>
        </fieldset>
        <footer>
          <button type="submit">Save</button>
          <span className={`status ${status?.kind ?? ''}`} role="status">
            {status?.text}
          </span>
        </footer>
      </form>
    </main>
  );
}
