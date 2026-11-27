import { contextBridge, ipcRenderer } from 'electron';
import type { PlayerProfile } from '../shared/types';

contextBridge.exposeInMainWorld('vaultbreak', {
  getLocalIps: () => ipcRenderer.invoke('lan:get-ips'),
  launchGame: () => ipcRenderer.invoke('app:launch-game'),
  quitApp: () => ipcRenderer.invoke('app:quit'),
  toggleFullscreen: (fs: boolean) => ipcRenderer.invoke('app:fullscreen', fs),
  loadProfile: () => ipcRenderer.invoke('profile:load'),
  saveProfile: (profile: PlayerProfile) => ipcRenderer.invoke('profile:save', profile),
  hostLanServer: (hostName: string, roomTitle: string) => ipcRenderer.invoke('lan:host', hostName, roomTitle),
  stopLanServer: () => ipcRenderer.invoke('lan:stop'),
  scanLanServers: () => ipcRenderer.invoke('lan:scan'),
});
