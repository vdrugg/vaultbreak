import { describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { createStarterProfile, makeItemStack } from '../src/shared/items';
import { GameSimulation } from '../src/shared/sim';
import { LanHostServer } from '../src/electron/lanServer';
import type { NetServerMessage } from '../src/shared/types';

describe('Simulation Combat, Safe Breaching & LAN Co-op Sync', () => {
  it('simulates movement, safe breaching progress, and extraction completion', () => {
    let extractedOk = false;
    const sim = new GameSimulation((_pid, extracted) => {
      extractedOk = extracted;
    });
    const prof = createStarterProfile('Соло');
    prof.equipment.breacher = makeItemStack('breach_cutter', 1);
    sim.addOrUpdatePlayer('p1', 'Соло', true, prof);
    sim.startRaid('docks', 4242);
    sim.enemies = []; // Isolate movement/breach/extraction mechanics in this test

    const safe = sim.containers.find((c) => c.requiredBreachTier >= 1)!;
    const p1 = sim.players.get('p1')!;
    p1.x = safe.x;
    p1.z = safe.z;

    for (let i = 0; i < 200; i++) {
      sim.setInput('p1', {
        moveX: 0,
        moveZ: 0,
        aimX: 1,
        aimZ: 0,
        sprint: false,
        crouch: false,
        fire: false,
        reload: false,
        interact: true,
        flashlight: true,
        activeSlot: 1,
      });
      sim.step(0.05);
      if (safe.breached) break;
    }
    expect(safe.breached).toBe(true);

    // Move to extraction zone and hold 6s
    const ext = sim.map.extractions[0];
    p1.x = ext.x;
    p1.z = ext.z;
    for (let i = 0; i < 140; i++) {
      sim.setInput('p1', {
        moveX: 0,
        moveZ: 0,
        aimX: 0,
        aimZ: 1,
        sprint: false,
        crouch: false,
        fire: false,
        reload: false,
        interact: false,
        flashlight: true,
        activeSlot: 1,
      });
      sim.step(0.05);
      if (extractedOk) break;
    }
    expect(extractedOk).toBe(true);
  });

  it('connects two LAN clients over WebSocket and synchronizes raid transition', async () => {
    const server = new LanHostServer();
    const started = await server.start('Хост', 'Тестовая комната', 17890);

    const connectClient = (name: string) =>
      new Promise<{ ws: WebSocket; msgs: NetServerMessage[] }>((resolve, reject) => {
        const ws = new WebSocket(`ws://127.0.0.1:${started.port}`);
        const msgs: NetServerMessage[] = [];
        ws.on('message', (d) => {
          const parsed = JSON.parse(d.toString()) as NetServerMessage;
          msgs.push(parsed);
          if (parsed.type === 'welcome') resolve({ ws, msgs });
        });
        ws.on('open', () => {
          ws.send(JSON.stringify({ type: 'hello', name, profile: createStarterProfile(name) }));
        });
        ws.on('error', reject);
      });

    const c1 = await connectClient('Игрок1');
    const c2 = await connectClient('Игрок2');

    // Host starts raid
    c1.ws.send(JSON.stringify({ type: 'start_raid', districtId: 'motel' }));

    await new Promise((r) => setTimeout(r, 200));
    expect(c2.msgs.some((m) => m.type === 'world_change' && m.districtId === 'motel')).toBe(true);
    const snapMsg = c2.msgs.filter((m) => m.type === 'snapshot').pop() as Extract<NetServerMessage, { type: 'snapshot' }> | undefined;
    expect(snapMsg?.snapshot.players.length).toBe(2);

    c1.ws.close();
    c2.ws.close();
    await server.stop();
  });
});
