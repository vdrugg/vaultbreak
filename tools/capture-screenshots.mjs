import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const electronExe = path.join(rootDir, 'node_modules', 'electron', 'dist', 'electron.exe');
const tempScript = path.join(rootDir, 'tools', '_capture_runner.cjs');
const outDir = path.join(rootDir, 'docs', 'screenshots');
const artDir = path.join(rootDir, 'public', 'assets', 'art');

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(artDir, { recursive: true });

const runnerCode = `
const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');

const rootDir = ${JSON.stringify(rootDir)};
const outDir = ${JSON.stringify(outDir)};
const artDir = ${JSON.stringify(artDir)};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-unsafe-swiftshader');

process.on('unhandledRejection', (err) => {
  console.error('CAPTURE_ERROR:', err);
  app.exit(1);
});

app.whenReady().then(async () => {
  const errors = [];
  let storedProfile = null;
  ipcMain.handle('profile:load', () => storedProfile);
  ipcMain.handle('profile:save', (_e, p) => { storedProfile = p; return true; });
  ipcMain.handle('lan:get-ips', () => ['192.168.1.42']);

  // 1) Capture Launcher
  const launcherWin = new BrowserWindow({
    width: 960, height: 620, frame: false, show: false,
    webPreferences: {
      offscreen: true,
      preload: path.join(rootDir, 'dist-electron', 'preload.cjs'),
      contextIsolation: true,
      backgroundThrottling: false
    }
  });
  let launcherFrame = null;
  launcherWin.webContents.setFrameRate(30);
  launcherWin.webContents.on('paint', (_e, _dirty, img) => { launcherFrame = img; });
  await launcherWin.loadFile(path.join(rootDir, 'dist-web', 'launcher.html'));
  await sleep(1200);
  if (launcherFrame) {
    fs.writeFileSync(path.join(outDir, '00_launcher.png'), launcherFrame.toPNG());
  }
  launcherWin.close();

  // 2) Capture Main Game via Offscreen Painting (reliable WebGL2 + UI capture!)
  const win = new BrowserWindow({
    width: 1440, height: 860, show: false,
    webPreferences: {
      offscreen: true,
      preload: path.join(rootDir, 'dist-electron', 'preload.cjs'),
      contextIsolation: true,
      backgroundThrottling: false
    }
  });
  let lastFrame = null;
  win.webContents.setFrameRate(30);
  win.webContents.on('paint', (_e, _dirty, img) => {
    lastFrame = img;
  });
  win.webContents.on('console-message', (details) => {
    if (details.level >= 2) errors.push('[game] ' + details.message);
  });
  win.webContents.on('render-process-gone', (_e, details) => {
    errors.push('[crash] ' + details.reason);
  });

  await win.loadFile(path.join(rootDir, 'dist-web', 'index.html'));
  await sleep(1600);

  const snap = async (destPath) => {
    await sleep(750);
    win.webContents.invalidate();
    await sleep(250);
    if (lastFrame) {
      fs.writeFileSync(destPath, lastFrame.toPNG());
    } else {
      errors.push('[cap ' + path.basename(destPath) + '] no painted frame');
    }
  };

  // Main Menu on High/Ultra preset
  await win.webContents.executeJavaScript(\`
    (() => {
      const app = window.__VAULTBREAK_APP__;
      app.settingsMgr.applyPreset('ultra');
      app.settingsMgr.updateGraphics({ renderScale: 1.0, showTelemetry: true });
    })()
  \`);
  await snap(path.join(outDir, '01_main_menu.png'));

  // Enter Base Hideout
  await win.webContents.executeJavaScript(\`document.querySelector('[data-m="solo"]').click()\`);
  await sleep(1000);
  await snap(path.join(outDir, '02_base_hideout.png'));

  // Tab Inventory with 3D Turntable
  await win.webContents.executeJavaScript(\`window.__VAULTBREAK_APP__.toggleInventory()\`);
  await sleep(900);
  await snap(path.join(outDir, '03_inventory_3d.png'));

  // Tech Tree
  await win.webContents.executeJavaScript(\`
    (() => {
      window.__VAULTBREAK_APP__.closeAllModals();
      window.__VAULTBREAK_APP__.openBaseStation('tech');
    })()
  \`);
  await snap(path.join(outDir, '04_tech_tree.png'));

  // Settings Modal
  await win.webContents.executeJavaScript(\`
    (() => {
      window.__VAULTBREAK_APP__.closeAllModals();
      window.__VAULTBREAK_APP__.settingsModal.open(window.__VAULTBREAK_APP__.uiLayer);
    })()
  \`);
  await snap(path.join(outDir, '06_settings_graphics.png'));

  const captureDistrict = async (did, artName, extraShot) => {
    await win.webContents.executeJavaScript(\`
      (() => {
        window.__VAULTBREAK_APP__.closeAllModals();
        window.__VAULTBREAK_APP__.net.startRaid('\${did}');
      })()
    \`);
    await sleep(1100);
    if (extraShot) {
      await snap(extraShot);
    }
    await win.webContents.executeJavaScript(\`window.__VAULTBREAK_APP__.hud.show(false)\`);
    await snap(path.join(artDir, artName));
    await win.webContents.executeJavaScript(\`window.__VAULTBREAK_APP__.hud.show(true)\`);
  };

  await captureDistrict('motel', 'district_motel.png', path.join(outDir, '05_raid_night.png'));
  await captureDistrict('sector7', 'district_sector7.png', null);
  await captureDistrict('bank', 'district_bank.png', null);
  await captureDistrict('citadel', 'district_citadel.png', null);

  const distArtDir = path.join(rootDir, 'dist-web', 'assets', 'art');
  fs.mkdirSync(distArtDir, { recursive: true });
  for (const name of ['district_motel.png', 'district_sector7.png', 'district_bank.png', 'district_citadel.png']) {
    if (fs.existsSync(path.join(artDir, name))) {
      fs.copyFileSync(path.join(artDir, name), path.join(distArtDir, name));
    }
  }

  await win.webContents.executeJavaScript(\`
    (() => {
      window.__VAULTBREAK_APP__.net.returnBase();
      setTimeout(() => window.__VAULTBREAK_APP__.openBaseStation('raids'), 200);
    })()
  \`);
  await sleep(900);
  await snap(path.join(outDir, '07_raid_districts.png'));

  console.log('CAPTURE_DONE errors=' + errors.length);
  if (errors.length) console.log(errors.join('\\n'));
  app.quit();
});
`;

fs.writeFileSync(tempScript, runnerCode, 'utf8');

const proc = spawn(electronExe, [tempScript], { cwd: rootDir, stdio: 'inherit' });
proc.on('exit', (code) => {
  try { fs.unlinkSync(tempScript); } catch {}
  process.exit(code ?? 0);
});
