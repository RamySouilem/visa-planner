import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { loadProfile, saveProfile } from '../shared/profile';
import { DEFAULT_PROFILE, type Profile } from '../shared/types';

const row = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, margin: '6px 0' } as const;

export function App() {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    void loadProfile().then(setProfile);
  }, []);

  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => {
    setSaved(false);
    setProfile((p) => ({ ...p, [key]: value }));
  };
  const num = (key: 'age' | 'experienceYearsInLastFive' | 'itExperienceYearsInLastSeven') => (e: ChangeEvent<HTMLInputElement>) =>
    set(key, Number(e.target.value));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    // localhost:3000 is granted at install; any other API address needs the user's consent.
    const origin = `${new URL(profile.apiBaseUrl).origin}/*`;
    if (origin !== 'http://localhost:3000/*') {
      const granted = await chrome.permissions.request({ origins: [origin] });
      if (!granted) return;
    }
    await saveProfile(profile);
    setSaved(true);
  };

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', fontSize: 13, padding: 16, width: 320 }}>
      <h1 style={{ fontSize: 16, margin: '0 0 4px' }}>Visa Planner</h1>
      <p style={{ margin: '0 0 12px', color: '#57606a' }}>
        Open a job ad on LinkedIn or StepStone. Your profile stays in your browser and is sent only to the API below.
      </p>
      <form onSubmit={onSubmit}>
        <label style={row}>
          Qualification
          <select value={profile.qualification} onChange={(e) => set('qualification', e.target.value as Profile['qualification'])}>
            <option value="degree">University degree</option>
            <option value="vocational">Vocational training</option>
            <option value="none">None recognised</option>
          </select>
        </label>
        <label style={row}>
          Degree in the last 3 years
          <input type="checkbox" checked={profile.degreeWithinLastThreeYears} onChange={(e) => set('degreeWithinLastThreeYears', e.target.checked)} />
        </label>
        <label style={row}>
          Years of experience (last 5)
          <input type="number" min={0} max={5} value={profile.experienceYearsInLastFive} onChange={num('experienceYearsInLastFive')} style={{ width: 60 }} />
        </label>
        <label style={row}>
          IT experience (last 7)
          <input type="number" min={0} max={7} value={profile.itExperienceYearsInLastSeven} onChange={num('itExperienceYearsInLastSeven')} style={{ width: 60 }} />
        </label>
        <label style={row}>
          Age
          <input type="number" min={16} max={100} value={profile.age} onChange={num('age')} style={{ width: 60 }} />
        </label>
        <label style={row}>
          Has children
          <input type="checkbox" checked={profile.hasChildren} onChange={(e) => set('hasChildren', e.target.checked)} />
        </label>
        <label style={row}>
          API address
          <input type="url" value={profile.apiBaseUrl} onChange={(e) => set('apiBaseUrl', e.target.value)} style={{ width: 170 }} />
        </label>
        <button type="submit" style={{ marginTop: 8 }}>Save</button>
        {saved && <span style={{ marginLeft: 8, color: '#1a7f37' }}>Saved</span>}
      </form>
    </main>
  );
}
