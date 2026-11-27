import type { AllSettings, GraphicsPresetId, GraphicsSettings } from '../../shared/types';

const STORAGE_KEY = 'vaultbreak_settings_v1';

export const GRAPHICS_PRESETS: Record<Exclude<GraphicsPresetId, 'custom'>, Omit<GraphicsSettings, 'fullscreen' | 'showTelemetry'>> = {
  low: {
    preset: 'low',
    renderScale: 0.65,
    shadows: 'off',
    ssao: false,
    bloom: false,
    antiAliasing: 'off',
    textureDetail: 'low',
    particles: 'low',
    weatherEffects: false,
    reflections: false,
    fpsLimit: 60,
  },
  medium: {
    preset: 'medium',
    renderScale: 0.85,
    shadows: 'low',
    ssao: false,
    bloom: true,
    antiAliasing: 'fxaa',
    textureDetail: 'medium',
    particles: 'medium',
    weatherEffects: true,
    reflections: false,
    fpsLimit: 60,
  },
  high: {
    preset: 'high',
    renderScale: 1.0,
    shadows: 'medium',
    ssao: true,
    bloom: true,
    antiAliasing: 'fxaa',
    textureDetail: 'high',
    particles: 'high',
    weatherEffects: true,
    reflections: true,
    fpsLimit: 120,
  },
  ultra: {
    preset: 'ultra',
    renderScale: 1.15,
    shadows: 'high',
    ssao: true,
    bloom: true,
    antiAliasing: 'smaa',
    textureDetail: 'high',
    particles: 'high',
    weatherEffects: true,
    reflections: true,
    fpsLimit: 0,
  },
};

export function createDefaultSettings(): AllSettings {
  return {
    graphics: {
      ...GRAPHICS_PRESETS.high,
      fullscreen: false,
      showTelemetry: true,
    },
    audio: {
      masterVolume: 0.75,
      sfxVolume: 0.85,
      ambientVolume: 0.5,
      uiVolume: 0.7,
    },
    gameplay: {
      cameraShake: 0.7,
      autoReload: true,
      showLaserSight: true,
      playerName: 'Оперативник',
    },
    keybindings: {
      moveUp: 'KeyW',
      moveDown: 'KeyS',
      moveLeft: 'KeyA',
      moveRight: 'KeyD',
      sprint: 'ShiftLeft',
      crouch: 'KeyC',
      reload: 'KeyR',
      interact: 'KeyE',
      flashlight: 'KeyF',
      inventory: 'Tab',
      quickHeal: 'Digit4',
    },
  };
}

export class SettingsManager {
  private settings: AllSettings;
  private listeners = new Set<(s: AllSettings) => void>();

  constructor() {
    this.settings = this.load();
  }

  private load(): AllSettings {
    const defaults = createDefaultSettings();
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<AllSettings>;
          return {
            graphics: { ...defaults.graphics, ...(parsed.graphics ?? {}) },
            audio: { ...defaults.audio, ...(parsed.audio ?? {}) },
            gameplay: { ...defaults.gameplay, ...(parsed.gameplay ?? {}) },
            keybindings: { ...defaults.keybindings, ...(parsed.keybindings ?? {}) },
          };
        }
      }
    } catch {
      // Ignore corrupt storage
    }
    return defaults;
  }

  public get(): AllSettings {
    return this.settings;
  }

  public save(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
      }
    } catch {
      // Ignore
    }
    for (const cb of this.listeners) cb(this.settings);
  }

  public subscribe(cb: (s: AllSettings) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public applyPreset(preset: Exclude<GraphicsPresetId, 'custom'>): void {
    const p = GRAPHICS_PRESETS[preset];
    this.settings.graphics = {
      ...this.settings.graphics,
      ...p,
    };
    this.save();
  }

  public updateGraphics(patch: Partial<GraphicsSettings>): void {
    this.settings.graphics = {
      ...this.settings.graphics,
      ...patch,
      preset: patch.preset ?? 'custom',
    };
    this.save();
  }

  public updateAudio(patch: Partial<AllSettings['audio']>): void {
    this.settings.audio = { ...this.settings.audio, ...patch };
    this.save();
  }

  public updateGameplay(patch: Partial<AllSettings['gameplay']>): void {
    this.settings.gameplay = { ...this.settings.gameplay, ...patch };
    this.save();
  }

  public resetAll(): void {
    this.settings = createDefaultSettings();
    this.save();
  }
}
