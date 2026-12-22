import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { loadProfile, saveProfile } from '../shared/profile';
import { DEFAULT_PROFILE, type Profile } from '../shared/types';

type Status = { kind: 'ok' | 'error'; text: string } | null;

export function App() {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [status, setStatus] = useState<Status>(null);

  useEffect(() => {
    void loadProfile().then(setProfile);
  }, []);

  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => {
    setStatus(null);
    setProfile((p) => ({ ...p, [key]: value }));
  };
  const num = (key: 'age' | 'experienceYearsInLastFive' | 'itExperienceYearsInLastSeven') => (e: ChangeEvent<HTMLInputElement>) =>
    set(key, Number(e.target.value));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    let origin: string;
    try {
      origin = `${new URL(profile.apiBaseUrl).origin}/*`;
    } catch {
      setStatus({ kind: 'error', text: 'Enter a full API address, like http://localhost:3000' });
      return;
    }
    // localhost:3000 is granted at install; any other API address needs the user's consent.
    if (origin !== 'http://localhost:3000/*' && !(await chrome.permissions.request({ origins: [origin] }))) {
      setStatus({ kind: 'error', text: 'Not saved: Chrome needs access to that address' });
      return;
    }
    await saveProfile(profile);
    setStatus({ kind: 'ok', text: 'Saved. Reload the job ad to recheck.' });
  };

  return (
    <main>
      <h1>Visa Planner</h1>
      <p>Open a job ad on LinkedIn or StepStone to see your visa routes, net pay and rent.</p>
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
          <legend>API</legend>
          <label className="field stack">
            Address
            <input type="url" value={profile.apiBaseUrl} onChange={(e) => set('apiBaseUrl', e.target.value)} />
          </label>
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
