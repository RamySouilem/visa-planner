import { DEFAULT_PROFILE, type Profile } from './types';

const KEY = 'profile';

export async function loadProfile(): Promise<Profile> {
  const stored = await chrome.storage.sync.get(KEY);
  return { ...DEFAULT_PROFILE, ...(stored[KEY] as Partial<Profile> | undefined) };
}

export async function saveProfile(profile: Profile): Promise<void> {
  await chrome.storage.sync.set({ [KEY]: profile });
}
