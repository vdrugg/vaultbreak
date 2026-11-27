import './launcher.css';
import { GRAPHICS_PRESETS } from '../client/settings/SettingsManager';
import type { GraphicsPresetId } from '../shared/types';

interface LauncherBridge {
  getLocalIps?: () => Promise<string[]>;
  launchGame?: () => Promise<void>;
  quitApp?: () => Promise<void>;
}

const bridge = (window as unknown as { vaultbreak?: LauncherBridge }).vaultbreak;

const ipsBox = document.getElementById('lan-ips-box')!;
if (bridge?.getLocalIps) {
  void bridge.getLocalIps().then((ips) => {
    ipsBox.textContent = ips.length ? ips.map((ip) => `${ip}:7777`).join('  |  ') : '127.0.0.1:7777 (оффлайн)';
  });
} else {
  ipsBox.textContent = 'Веб-режим: подключитесь к хосту по Wi-Fi';
}

const STORAGE_KEY = 'vaultbreak_settings_v1';
const pills = document.querySelectorAll('#preset-pills .pill');
pills.forEach((p) => {
  p.addEventListener('click', () => {
    pills.forEach((x) => x.classList.remove('active'));
    p.classList.add('active');
    const pid = p.getAttribute('data-p') as Exclude<GraphicsPresetId, 'custom'>;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      parsed.graphics = { ...(parsed.graphics ?? {}), ...GRAPHICS_PRESETS[pid] };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    } catch {
      // Ignore
    }
  });
});

document.getElementById('btn-launch')?.addEventListener('click', () => {
  if (bridge?.launchGame) void bridge.launchGame();
  else window.location.href = './index.html';
});

document.getElementById('btn-close')?.addEventListener('click', () => {
  if (bridge?.quitApp) void bridge.quitApp();
  else window.close();
});
