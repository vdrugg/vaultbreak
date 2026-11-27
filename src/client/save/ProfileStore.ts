import { createStarterProfile } from '../../shared/items';
import type { PlayerProfile } from '../../shared/types';

const STORAGE_KEY = 'vaultbreak_profile_v1';

interface ElectronBridge {
  loadProfile?: () => Promise<PlayerProfile | null>;
  saveProfile?: (p: PlayerProfile) => Promise<boolean>;
}

function getBridge(): ElectronBridge | undefined {
  return (window as unknown as { vaultbreak?: ElectronBridge }).vaultbreak;
}

export class ProfileStore {
  public async load(defaultCallsign: string): Promise<PlayerProfile> {
    const bridge = getBridge();
    if (bridge?.loadProfile) {
      try {
        const disk = await bridge.loadProfile();
        if (disk && disk.version === 1) return disk;
      } catch {
        // Fallback to localStorage
      }
    }

    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as PlayerProfile;
          if (parsed && parsed.version === 1) return parsed;
        }
      }
    } catch {
      // Ignore
    }

    const fresh = createStarterProfile(defaultCallsign);
    await this.save(fresh);
    return fresh;
  }

  public async save(profile: PlayerProfile): Promise<void> {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
      }
    } catch {
      // Ignore
    }
    const bridge = getBridge();
    if (bridge?.saveProfile) {
      try {
        await bridge.saveProfile(profile);
      } catch {
        // Ignore
      }
    }
  }
}
