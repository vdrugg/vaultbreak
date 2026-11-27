import { app, BrowserWindow, ipcMain } from 'electron';
import fs from 'fs';
import path from 'path';
import type { PlayerProfile } from '../shared/types';
import { getLocalIpv4Addresses, LanHostServer, scanLanRooms } from './lanServer';

let launcherWin: BrowserWindow | null = null;
let gameWin: BrowserWindow | null = null;
const lanHost = new LanHostServer();

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
const distWebDir = path.join(__dirname, '..', 'dist-web');
const iconPath = path.join(__dirname, '..', 'public', 'assets', 'art', 'icon.png');

function getProfilePath(): string {
  return path.join(app.getPath('userData'), 'profile.v1.json');
}

function createLauncherWindow(): void {
  launcherWin = new BrowserWindow({
    width: 960,
    height: 620,
    resizable: false,
    frame: false,
    backgroundColor: '#0a0d12',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    void launcherWin.loadURL(`${process.env.VITE_DEV_SERVER_URL}/launcher.html`);
  } else {
    void launcherWin.loadFile(path.join(distWebDir, 'launcher.html'));
  }

  launcherWin.on('closed', () => {
    launcherWin = null;
  });
}

function createGameWindow(): void {
  if (gameWin) {
    gameWin.focus();
    return;
  }

  gameWin = new BrowserWindow({
    width: 1440,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#090c10',
    autoHideMenuBar: true,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    void gameWin.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    void gameWin.loadFile(path.join(distWebDir, 'index.html'));
  }

  gameWin.on('closed', () => {
    gameWin = null;
    void lanHost.stop();
  });
}

app.whenReady().then(() => {
  // Support direct --game launch flag (useful for quick boot & screenshot harness)
  if (process.argv.includes('--game')) {
    createGameWindow();
  } else {
    createLauncherWindow();
  }

  ipcMain.handle('app:launch-game', () => {
    createGameWindow();
    if (launcherWin) launcherWin.close();
  });

  ipcMain.handle('app:quit', () => {
    void lanHost.stop();
    app.quit();
  });

  ipcMain.handle('app:fullscreen', (_ev, fsFlag: boolean) => {
    if (gameWin) gameWin.setFullScreen(Boolean(fsFlag));
  });

  ipcMain.handle('profile:load', () => {
    try {
      const p = getProfilePath();
      if (!fs.existsSync(p)) return null;
      return JSON.parse(fs.readFileSync(p, 'utf8')) as PlayerProfile;
    } catch {
      return null;
    }
  });

  ipcMain.handle('profile:save', (_ev, profile: PlayerProfile) => {
    try {
      const p = getProfilePath();
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, JSON.stringify(profile, null, 2), 'utf8');
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('lan:get-ips', () => getLocalIpv4Addresses());

  ipcMain.handle('lan:host', async (_ev, hostName: string, roomTitle: string) => {
    try {
      const res = await lanHost.start(hostName, roomTitle);
      return { ok: true, port: res.port, ips: res.ips };
    } catch (err) {
      return { ok: false, port: 7777, ips: [], error: (err as Error).message };
    }
  });

  ipcMain.handle('lan:stop', async () => {
    await lanHost.stop();
  });

  ipcMain.handle('lan:scan', async () => {
    return scanLanRooms(1200);
  });
});

app.on('window-all-closed', () => {
  void lanHost.stop();
  if (process.platform !== 'darwin') app.quit();
});
