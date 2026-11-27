import { addItemToStash, ITEM_CATALOG } from '../../shared/items';
import { GameSimulation } from '../../shared/sim';
import type {
  EquipSlotId,
  ItemStack,
  LanServerAdvert,
  NetClientMessage,
  NetServerMessage,
  PlayerProfile,
  RaidSnapshot,
  SimPlayerInput,
  WorldMapData,
} from '../../shared/types';

export interface NetCallbacks {
  onWelcome: (playerId: string, map: WorldMapData, mode: 'base' | 'raid', districtId: string) => void;
  onWorldChange: (map: WorldMapData, mode: 'base' | 'raid', districtId: string) => void;
  onSnapshot: (snapshot: RaidSnapshot) => void;
  onRaidResult: (result: Extract<NetServerMessage, { type: 'raid_result' }>) => void;
  onError: (msg: string) => void;
  onDisconnect: () => void;
}

export interface ElectronLanBridge {
  hostLanServer?: (hostName: string, roomTitle: string) => Promise<{ ok: boolean; port: number; ips: string[]; error?: string }>;
  stopLanServer?: () => Promise<void>;
  scanLanServers?: () => Promise<LanServerAdvert[]>;
  getLocalIps?: () => Promise<string[]>;
  toggleFullscreen?: (fs: boolean) => Promise<void>;
  quitApp?: () => Promise<void>;
}

export function getElectronBridge(): ElectronLanBridge | undefined {
  return (window as unknown as { vaultbreak?: ElectronLanBridge }).vaultbreak;
}

export class GameNetClient {
  private ws: WebSocket | null = null;
  private localSim: GameSimulation | null = null;
  private localTimer: ReturnType<typeof setInterval> | null = null;
  private localPlayerId = 'local_1';
  private callbacks: NetCallbacks;

  constructor(callbacks: NetCallbacks) {
    this.callbacks = callbacks;
  }

  public isConnected(): boolean {
    return this.localSim !== null || (this.ws !== null && this.ws.readyState === WebSocket.OPEN);
  }

  public isSolo(): boolean {
    return this.localSim !== null;
  }

  public startSolo(profile: PlayerProfile): void {
    this.disconnect();
    this.localPlayerId = 'local_1';
    this.localSim = new GameSimulation((pid, extracted, playerState, safesCracked) => {
      let earnedRub = 0;
      if (extracted) {
        for (const s of playerState.backpack) {
          const def = ITEM_CATALOG[s.itemId];
          if (def?.category === 'valuable') earnedRub += Math.round(def.valueRub * 0.65 * s.qty);
        }
      }
      this.callbacks.onRaidResult({
        type: 'raid_result',
        extracted,
        playerId: pid,
        earnedRub,
        backpack: JSON.parse(JSON.stringify(playerState.backpack)),
        safeBox: JSON.parse(JSON.stringify(playerState.safeBox)),
        kills: playerState.kills,
        safesCracked,
      });
    });

    this.localSim.addOrUpdatePlayer(this.localPlayerId, profile.callsign, true, profile);
    const map = this.localSim.startHideout();
    this.callbacks.onWelcome(this.localPlayerId, map, 'base', 'hideout');

    this.localTimer = setInterval(() => {
      if (!this.localSim) return;
      this.localSim.step(1 / 30);
      this.callbacks.onSnapshot(this.localSim.getSnapshot());
    }, 33);
  }

  public connectLan(url: string, profile: PlayerProfile): void {
    this.disconnect();
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.send({ type: 'hello', name: profile.callsign, profile });
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as NetServerMessage;
        if (msg.type === 'welcome') {
          this.localPlayerId = msg.playerId;
          this.callbacks.onWelcome(msg.playerId, msg.map, msg.mode, msg.districtId);
        } else if (msg.type === 'world_change') {
          this.callbacks.onWorldChange(msg.map, msg.mode, msg.districtId);
        } else if (msg.type === 'snapshot') {
          this.callbacks.onSnapshot(msg.snapshot);
        } else if (msg.type === 'raid_result') {
          this.callbacks.onRaidResult(msg);
        } else if (msg.type === 'error') {
          this.callbacks.onError(msg.message);
        }
      } catch {
        // Ignore bad frame
      }
    };

    ws.onerror = () => {
      this.callbacks.onError('Не удалось подключиться к LAN-серверу.');
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
        this.callbacks.onDisconnect();
      }
    };
  }

  public sendInput(input: SimPlayerInput): void {
    if (this.localSim) {
      this.localSim.setInput(this.localPlayerId, input);
      return;
    }
    this.send({ type: 'input', input });
  }

  public syncProfile(profile: PlayerProfile): void {
    if (this.localSim) {
      this.localSim.addOrUpdatePlayer(this.localPlayerId, profile.callsign, true, profile);
      return;
    }
    this.send({ type: 'sync_profile', profile });
  }

  public startRaid(districtId: string): void {
    if (this.localSim) {
      const map = this.localSim.startRaid(districtId);
      this.callbacks.onWorldChange(map, 'raid', districtId);
      return;
    }
    this.send({ type: 'start_raid', districtId });
  }

  public returnBase(): void {
    if (this.localSim) {
      const map = this.localSim.startHideout();
      this.callbacks.onWorldChange(map, 'base', 'hideout');
      return;
    }
    this.send({ type: 'return_base' });
  }

  public takeLoot(containerId: string, itemUid: string): void {
    if (this.localSim) {
      this.localSim.takeLootItem(this.localPlayerId, containerId, itemUid);
      return;
    }
    this.send({ type: 'loot_take', containerId, itemUid });
  }

  public takeAllLoot(containerId: string): void {
    if (this.localSim) {
      this.localSim.takeAllLoot(this.localPlayerId, containerId);
      return;
    }
    this.send({ type: 'loot_take_all', containerId });
  }

  public swapEquipInRaid(fromArea: 'backpack' | 'safeBox', uid: string, targetSlot?: EquipSlotId): void {
    if (this.localSim) {
      this.localSim.swapEquipFromRaid(this.localPlayerId, fromArea, uid, targetSlot);
      return;
    }
    this.send({ type: 'equip_swap', fromArea, uid, targetSlot });
  }

  public disconnect(): void {
    if (this.localTimer) {
      clearInterval(this.localTimer);
      this.localTimer = null;
    }
    this.localSim = null;
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      old.close();
    }
  }

  private send(msg: NetClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }
}

export function applyRaidOutcomeToProfile(
  profile: PlayerProfile,
  extracted: boolean,
  backpack: ItemStack[],
  safeBox: ItemStack[],
  kills: number,
  safesCracked: number
): void {
  profile.totalRaids += 1;
  profile.totalKills += kills;
  profile.safesCracked += safesCracked;
  profile.safeBox = safeBox;

  if (extracted) {
    profile.successfulExtractions += 1;
    // Move extracted raid loot neatly into stash, keeping ammo/meds or everything in stash
    for (const item of backpack) {
      addItemToStash(profile.stash, item.itemId, item.qty);
    }
    profile.backpack = [];
  } else {
    // Lost backpack items on death, safeBox stays intact!
    profile.backpack = [];
  }
}
