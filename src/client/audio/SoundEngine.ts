import { ITEM_CATALOG } from '../../shared/items';
import type { AudioSettings } from '../../shared/types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private settings: AudioSettings;
  private ambientGain: GainNode | null = null;
  private ambientRunning = false;

  constructor(settings: AudioSettings) {
    this.settings = settings;
  }

  public updateSettings(settings: AudioSettings): void {
    this.settings = settings;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(
        settings.masterVolume * settings.ambientVolume * 0.08,
        this.ctx.currentTime,
        0.1
      );
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      // Precompute 1s white noise buffer
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < sr; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private sfxGain(): number {
    return this.settings.masterVolume * this.settings.sfxVolume;
  }

  private uiGain(): number {
    return this.settings.masterVolume * this.settings.uiVolume;
  }

  public startAmbient(): void {
    if (this.ambientRunning) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    this.ambientRunning = true;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;

    const gain = ctx.createGain();
    gain.gain.value = this.settings.masterVolume * this.settings.ambientVolume * 0.08;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    this.ambientGain = gain;
  }

  public playUiClick(pitch = 620): void {
    const vol = this.uiGain() * 0.14;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, ctx.currentTime + 0.045);

    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.055);
  }

  public playGunshot(weaponId: string, distanceAtten = 1): void {
    const vol = this.sfxGain() * 0.34 * distanceAtten;
    if (vol <= 0.005) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const def = ITEM_CATALOG[weaponId]?.weapon;
    const suppressed = def?.suppressed ?? false;
    const isShotgun = def?.lengthClass === 'shotgun';
    const isDmr = def?.lengthClass === 'dmr';

    // Punch body
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = suppressed ? 'sine' : 'sawtooth';
    osc.frequency.setValueAtTime(suppressed ? 240 : isShotgun ? 110 : isDmr ? 135 : 175, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(35, ctx.currentTime + (suppressed ? 0.05 : 0.12));
    oscGain.gain.setValueAtTime(vol * (suppressed ? 0.45 : 0.9), ctx.currentTime);
    oscGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (suppressed ? 0.07 : 0.16));
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);

    // Crack noise
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = suppressed ? 'bandpass' : 'lowpass';
    filter.frequency.value = suppressed ? 1800 : isShotgun ? 2400 : 4200;

    const nGain = ctx.createGain();
    const dur = suppressed ? 0.06 : isShotgun ? 0.24 : 0.14;
    nGain.gain.setValueAtTime(vol * (suppressed ? 0.35 : 1.0), ctx.currentTime);
    nGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start();
    noise.stop(ctx.currentTime + dur + 0.02);
  }

  public playFootstep(sprinting: boolean): void {
    const vol = this.sfxGain() * (sprinting ? 0.11 : 0.06);
    if (vol <= 0.002) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = sprinting ? 680 : 480;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
    noise.stop(ctx.currentTime + 0.07);
  }

  public playDecoderBeep(done = false): void {
    const vol = this.sfxGain() * 0.16;
    if (vol <= 0.002) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(done ? 1180 : 840, ctx.currentTime);
    if (done) osc.frequency.setValueAtTime(1480, ctx.currentTime + 0.07);

    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (done ? 0.22 : 0.06));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (done ? 0.24 : 0.07));
  }

  public playAlarmSiren(): void {
    const vol = this.sfxGain() * 0.12;
    if (vol <= 0.002) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(790, ctx.currentTime + 0.28);
    osc.frequency.linearRampToValueAtTime(480, ctx.currentTime + 0.56);

    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.62);
  }
}
