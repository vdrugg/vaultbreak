import dgram from 'dgram';
import os from 'os';
import { WebSocket, WebSocketServer } from 'ws';
import { ITEM_CATALOG } from '../shared/items';
import { GameSimulation } from '../shared/sim';
import type { LanServerAdvert, NetClientMessage, NetServerMessage } from '../shared/types';

export function getLocalIpv4Addresses(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const list of Object.values(nets)) {
    if (!list) continue;
    for (const info of list) {
      if (info.family === 'IPv4' && !info.internal) {
        ips.push(info.address);
      }
    }
  }
  return ips;
}

export class LanHostServer {
  private wss: WebSocketServer | null = null;
  private sim: GameSimulation;
  private clients = new Map<string, WebSocket>();
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private advertTimer: ReturnType<typeof setInterval> | null = null;
  private udpSocket: dgram.Socket | null = null;
  private port = 7777;
  private roomId = `room_${Date.now().toString(36)}`;
  private hostName = 'Host';
  private roomTitle = 'VAULTBREAK LAN';

  constructor() {
    this.sim = new GameSimulation((pid, extracted, playerState, safesCracked) => {
      const ws = this.clients.get(pid);
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      let earnedRub = 0;
      if (extracted) {
        for (const s of playerState.backpack) {
          const def = ITEM_CATALOG[s.itemId];
          if (def?.category === 'valuable') earnedRub += Math.round(def.valueRub * 0.65 * s.qty);
        }
      }
      this.send(ws, {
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
    this.sim.startHideout();
  }

  public async start(hostName: string, roomTitle: string, preferredPort = 7777): Promise<{ port: number; ips: string[] }> {
    await this.stop();
    this.hostName = hostName;
    this.roomTitle = roomTitle;

    let boundPort = preferredPort;
    let wss: WebSocketServer | null = null;
    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        wss = await new Promise<WebSocketServer>((resolve, reject) => {
          const server = new WebSocketServer({ host: '0.0.0.0', port: preferredPort + attempt });
          server.once('listening', () => resolve(server));
          server.once('error', (err) => reject(err));
        });
        boundPort = preferredPort + attempt;
        break;
      } catch {
        // Try next port
      }
    }
    if (!wss) throw new Error('Не удалось открыть LAN-порт.');

    this.wss = wss;
    this.port = boundPort;

    let seq = 1;
    wss.on('connection', (ws) => {
      if (this.clients.size >= 4) {
        this.send(ws, { type: 'error', message: 'Комната заполнена (макс. 4 игрока).' });
        ws.close();
        return;
      }
      const pid = `lan_${seq++}`;
      this.clients.set(pid, ws);

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString()) as NetClientMessage;
          this.handleMessage(pid, ws, msg);
        } catch {
          // Ignore invalid packet
        }
      });

      ws.on('close', () => {
        this.clients.delete(pid);
        this.sim.removePlayer(pid);
      });
    });

    this.tickTimer = setInterval(() => {
      this.sim.step(1 / 30);
      const snap = this.sim.getSnapshot();
      const payload = JSON.stringify({ type: 'snapshot', snapshot: snap } satisfies NetServerMessage);
      for (const ws of this.clients.values()) {
        if (ws.readyState === WebSocket.OPEN) ws.send(payload);
      }
    }, 33);

    try {
      const udp = dgram.createSocket('udp4');
      udp.bind(() => {
        udp.setBroadcast(true);
      });
      this.udpSocket = udp;
      this.advertTimer = setInterval(() => this.broadcastAdvert(), 1200);
    } catch {
      // UDP optional if blocked
    }

    return { port: this.port, ips: getLocalIpv4Addresses() };
  }

  private broadcastAdvert(): void {
    if (!this.udpSocket) return;
    const ips = getLocalIpv4Addresses();
    const advert: LanServerAdvert = {
      id: this.roomId,
      hostName: this.hostName,
      roomTitle: this.roomTitle,
      ip: ips[0] ?? '127.0.0.1',
      port: this.port,
      players: this.clients.size,
      maxPlayers: 4,
      mode: this.sim.mode,
      districtId: this.sim.districtId,
    };
    const buf = Buffer.from(JSON.stringify({ magic: 'VAULTBREAK_LAN', advert }));
    try {
      this.udpSocket.send(buf, 0, buf.length, 7778, '255.255.255.255');
    } catch {
      // Ignore broadcast errors on offline adapters
    }
  }

  private handleMessage(pid: string, ws: WebSocket, msg: NetClientMessage): void {
    if (msg.type === 'hello') {
      const isHost = this.clients.size === 1;
      this.sim.addOrUpdatePlayer(pid, msg.name, isHost, msg.profile);
      this.send(ws, {
        type: 'welcome',
        playerId: pid,
        seed: this.sim.seed,
        map: this.sim.map,
        mode: this.sim.mode,
        districtId: this.sim.districtId,
      });
    } else if (msg.type === 'sync_profile') {
      const isHost = this.sim.players.get(pid)?.isHost ?? false;
      this.sim.addOrUpdatePlayer(pid, msg.profile.callsign, isHost, msg.profile);
    } else if (msg.type === 'input') {
      this.sim.setInput(pid, msg.input);
    } else if (msg.type === 'start_raid') {
      const map = this.sim.startRaid(msg.districtId);
      this.broadcast({
        type: 'world_change',
        seed: this.sim.seed,
        map,
        mode: 'raid',
        districtId: msg.districtId,
      });
    } else if (msg.type === 'return_base') {
      const map = this.sim.startHideout();
      this.broadcast({
        type: 'world_change',
        seed: this.sim.seed,
        map,
        mode: 'base',
        districtId: 'hideout',
      });
    } else if (msg.type === 'loot_take') {
      this.sim.takeLootItem(pid, msg.containerId, msg.itemUid);
    } else if (msg.type === 'loot_take_all') {
      this.sim.takeAllLoot(pid, msg.containerId);
    } else if (msg.type === 'equip_swap') {
      this.sim.swapEquipFromRaid(pid, msg.fromArea, msg.uid, msg.targetSlot);
    }
  }

  private send(ws: WebSocket, msg: NetServerMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  private broadcast(msg: NetServerMessage): void {
    const raw = JSON.stringify(msg);
    for (const ws of this.clients.values()) {
      if (ws.readyState === WebSocket.OPEN) ws.send(raw);
    }
  }

  public async stop(): Promise<void> {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.advertTimer) {
      clearInterval(this.advertTimer);
      this.advertTimer = null;
    }
    if (this.udpSocket) {
      try {
        this.udpSocket.close();
      } catch {
        // Ignore
      }
      this.udpSocket = null;
    }
    for (const ws of this.clients.values()) ws.close();
    this.clients.clear();
    if (this.wss) {
      const server = this.wss;
      this.wss = null;
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }
}

export function scanLanRooms(timeoutMs = 1500): Promise<LanServerAdvert[]> {
  return new Promise((resolve) => {
    const found = new Map<string, LanServerAdvert>();
    let socket: dgram.Socket | null = null;
    try {
      socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      socket.on('message', (buf, rinfo) => {
        try {
          const parsed = JSON.parse(buf.toString()) as { magic?: string; advert?: LanServerAdvert };
          if (parsed.magic === 'VAULTBREAK_LAN' && parsed.advert) {
            parsed.advert.ip = rinfo.address || parsed.advert.ip;
            found.set(parsed.advert.id, parsed.advert);
          }
        } catch {
          // Ignore non-game UDP noise
        }
      });
      socket.on('error', () => {
        try { socket?.close(); } catch {}
        resolve([...found.values()]);
      });
      socket.bind(7778);
    } catch {
      resolve([]);
      return;
    }

    setTimeout(() => {
      try { socket?.close(); } catch {}
      resolve([...found.values()]);
    }, timeoutMs);
  });
}
